"""초기화와 명시적 번역 실행의 Makefile 경계 검증."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


class MakefileEntrypointTests(unittest.TestCase):
    """외부 명령을 대체하고 실제 Make target을 실행하는 회귀 검사."""

    def run_make(self, target: str, **variables: str) -> list[dict]:
        with tempfile.TemporaryDirectory(prefix="project with spaces ") as temporary:
            root = Path(temporary)
            shutil.copyfile(REPOSITORY_ROOT / "Makefile", root / "Makefile")
            shutil.copyfile(
                REPOSITORY_ROOT / "docker-compose.yml", root / "docker-compose.yml"
            )
            (root / ".env").write_text("OPENAI_API_KEY=fixture-only\n", encoding="utf-8")
            commands = root / "commands.jsonl"
            binaries = root / "bin"
            binaries.mkdir()
            fixture = f"#!{sys.executable}\n" + """\
import json
import os
import sys
from pathlib import Path

command = Path(sys.argv[0]).name
args = sys.argv[1:]
entry = {"command": command, "args": args}
if command == "docker" and args[:2] == ["compose", "run"]:
    entry["environment"] = {
        args[index + 1]: os.environ.get(args[index + 1])
        for index, argument in enumerate(args[:-1])
        if argument == "-e" and "=" not in args[index + 1]
    }
with Path(os.environ["MAKEFILE_TEST_COMMAND_LOG"]).open("a", encoding="utf-8") as log:
    log.write(json.dumps(entry) + "\\n")

if command == "docker":
    allowed = (
        args in (
            ["compose", "version"], ["info"],
            ["compose", "up", "-d", "build"], ["compose", "build", "translate"],
        )
        or (args[:2] == ["run", "--rm"] and "node:24-alpine" in args)
        or (args[:2] == ["compose", "run"] and "translate" in args)
    )
    if not allowed:
        raise SystemExit(97)
elif command == "curl":
    output = Path(args[args.index("-o") + 1])
    output.write_text("Behavioral guidelines to reduce common LLM coding mistakes\\n", encoding="utf-8")
elif command == "specify":
    sys.stdin.readline()
"""
            for command in ("docker", "curl", "specify", "uv"):
                executable = binaries / command
                executable.write_text(fixture, encoding="utf-8")
                executable.chmod(0o755)

            mktemp = binaries / "mktemp"
            mktemp.write_text(
                f"#!{sys.executable}\n"
                "import os, tempfile\n"
                "fd, path = tempfile.mkstemp(dir=os.environ['MAKEFILE_TEST_ROOT'])\n"
                "os.close(fd)\nprint(path)\n",
                encoding="utf-8",
            )
            mktemp.chmod(0o755)

            environment = {
                key: os.environ[key]
                for key in ("LANG", "LC_ALL", "TMPDIR", "SYSTEMROOT")
                if key in os.environ
            }
            environment.update(
                {
                    "PATH": str(binaries)
                    + os.pathsep
                    + os.environ.get("PATH", os.defpath),
                    "MAKEFILE_TEST_COMMAND_LOG": str(commands),
                    "MAKEFILE_TEST_ROOT": str(root),
                    "OPENAI_API_KEY": "fixture-only",
                }
            )
            result = subprocess.run(
                [
                    "make",
                    "--no-print-directory",
                    target,
                    *[f"{key}={value}" for key, value in variables.items()],
                ],
                cwd=root,
                env=environment,
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            return [json.loads(line) for line in commands.read_text().splitlines()]

    def assert_initialization_only(self, calls: list[dict]) -> None:
        docker_calls = [call["args"] for call in calls if call["command"] == "docker"]
        self.assertEqual(docker_calls[:2], [["compose", "version"], ["info"]])
        self.assertEqual(len(docker_calls), 4)
        self.assertEqual(docker_calls[2], ["compose", "up", "-d", "build"])
        self.assertEqual(docker_calls[3][:2], ["run", "--rm"])
        self.assertTrue(docker_calls[3][docker_calls[3].index("-v") + 1].endswith(":/app"))
        self.assertIn("node:24-alpine", docker_calls[3])
        self.assertIn("npm install", docker_calls[3][-1])

    def test_init_prepares_dependencies_without_starting_translation(self) -> None:
        calls = self.run_make("init")
        self.assert_initialization_only(calls)
        self.assertEqual({call["command"] for call in calls}, {"docker"})

    def test_dev_runs_setup_targets_without_starting_translation(self) -> None:
        calls = self.run_make("dev")
        self.assert_initialization_only(calls)
        self.assertEqual(
            [call["command"] for call in calls],
            ["docker", "docker", "docker", "docker", "curl", "specify"],
        )
        self.assertEqual(
            calls[-1]["args"],
            ["init", "--here", "--ai", "claude", "--script", "sh"],
        )

    @unittest.skipUnless(shutil.which("docker"), "Docker is not installed")
    def test_compose_requires_translation_profile_for_default_startup(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            shutil.copyfile(
                REPOSITORY_ROOT / "docker-compose.yml", root / "docker-compose.yml"
            )
            (root / ".env").touch()
            environment = {"PATH": os.environ.get("PATH", os.defpath)}
            version = subprocess.run(
                ["docker", "compose", "version"], env=environment,
                capture_output=True, timeout=15, check=False,
            )
            if version.returncode:
                self.skipTest("Docker Compose is not installed")
            for profile, expected in (
                ([], ["build"]),
                (["--profile", "translation"], ["build", "translate"]),
            ):
                with self.subTest(profile=profile):
                    result = subprocess.run(
                        ["docker", "compose", *profile, "config", "--services"],
                        cwd=root,
                        env=environment,
                        capture_output=True,
                        text=True,
                        timeout=15,
                        check=False,
                    )
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertEqual(sorted(result.stdout.splitlines()), expected)

    def test_translate_explicitly_builds_and_runs_the_selected_document(self) -> None:
        arguments = 'plan --target docs.php --version 13.x --document collections.md'
        configured = {'CONTENT_SYNC_ENV': 'production',
                      'OPENAI_MODEL': 'primary', 'ANTHROPIC_MODEL': 'fallback', 'OPENROUTER_MODEL': 'vendor/last',
                      'ANTHROPIC_API_KEY': 'fixture-anthropic', 'OPENROUTER_API_KEY': 'fixture-openrouter'}
        calls = self.run_make("translate", ARGS=arguments, **configured)
        self.assertEqual([call["command"] for call in calls], ["docker", "docker"])
        self.assertEqual(calls[0]["args"], ["compose", "build", "translate"])
        run = calls[1]["args"]
        self.assertEqual(run[:2], ["compose", "run"])
        self.assertIn("--no-deps", run)
        self.assertEqual(
            run[run.index('translate'):], ["translate", *arguments.split()]
        )
        self.assertIn("OPENAI_API_KEY", run)
        for name in configured:
            self.assertEqual(run[run.index(name) - 1], '-e')
        self.assertEqual(calls[1]["environment"], {"OPENAI_API_KEY": "fixture-only", **configured})

    def test_local_alias_uses_the_same_content_entrypoint(self) -> None:
        for target in ('content-run', 'translation-run'):
            calls = self.run_make(target, ARGS='plan --group home')
            self.assertEqual(calls, [{'command': 'uv', 'args': [
                'run', '--env-file', '.env', '--project', 'content-sync', '--locked', 'python', 'content-sync/main.py',
                'plan', '--group', 'home',
            ]}])

    def test_stage_defaults_select_only_one_stage(self) -> None:
        for target, command in [('sync-run', 'sync'), ('translation-run', 'translate')]:
            calls = self.run_make(target)
            self.assertEqual(calls[0]['args'][-3:], [command, '--group', 'docs'])
        calls = self.run_make('translate')
        self.assertEqual(calls[1]['args'][-4:], ['translate', 'translate', '--group', 'docs'])

    def test_env_file_supports_export_and_preserves_quoted_values_and_explicit_environment(self) -> None:
        environment = {
            key: value for key, value in os.environ.items()
            if not key.startswith(("GIT_", "CONTENT_SYNC_", "OPENAI_", "ANTHROPIC_", "OPENROUTER_",
                                   "UV_ENV_", "UV_NO_ENV_", "UV_PROJECT_"))
        }
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            shutil.copyfile(REPOSITORY_ROOT / 'Makefile', root / 'Makefile')
            project = root / 'content-sync'
            project.mkdir()
            for name in ('pyproject.toml', 'uv.lock'):
                shutil.copyfile(REPOSITORY_ROOT / 'content-sync' / name, project / name)
            (project / 'main.py').write_text(
                'import json, os\nprint(json.dumps([os.environ.get(key) for key in '
                '["CONTENT_SYNC_ENV", "OPENAI_API_KEY", "OPENAI_MODEL", '
                '"ANTHROPIC_API_KEY", "ANTHROPIC_MODEL", "OPENROUTER_API_KEY", "OPENROUTER_MODEL"]]))\n'
            )
            literal = 'literal-$HOME-$(touch unwanted)-`touch backtick`'
            (root / '.env').write_text(
                '# comment\n\nexport CONTENT_SYNC_ENV=local\n'
                + "OPENAI_API_KEY='" + literal + "'\n"
                + 'OPENAI_MODEL="shared model"\nANTHROPIC_API_KEY=fixture-anthropic\nANTHROPIC_MODEL=fallback\n'
                + 'OPENROUTER_API_KEY=fixture-openrouter\nOPENROUTER_MODEL=vendor/last\n'
            )
            api_values = ['shared model', 'fixture-anthropic', 'fallback', 'fixture-openrouter', 'vendor/last']
            for explicit, expected in (
                ({}, ['local', literal, *api_values]),
                ({'CONTENT_SYNC_ENV': 'production'}, ['production', literal, *api_values]),
                ({'OPENAI_API_KEY': ''}, ['local', '', *api_values]),
            ):
                with self.subTest(explicit=explicit):
                    result = subprocess.run(['make', '--no-print-directory', 'content-run', 'ARGS='],
                        cwd=root, env={**environment, 'UV_OFFLINE': 'true', **explicit},
                        capture_output=True, text=True, timeout=30)
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertEqual(json.loads(result.stdout), expected)
                    self.assertFalse((root / 'unwanted').exists())
                    self.assertFalse((root / 'backtick').exists())
            (root / '.env').unlink()
            result = subprocess.run(['make', '--no-print-directory', 'content-run', 'ARGS='],
                cwd=root, env={**environment, 'UV_OFFLINE': 'true'}, capture_output=True, text=True, timeout=30)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(json.loads(result.stdout), [None] * 7)


if __name__ == "__main__":
    unittest.main()
