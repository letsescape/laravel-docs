import type {Transformer} from 'unified';
import type {Code, Root} from 'mdast';
import {visit} from 'unist-util-visit';

function detectLanguage(code: string, framework: string): string {
  const trimmed = code.trim();
  if (!trimmed) return '';

  const firstLine = trimmed.split('\n')[0].trim();

  // Shell/Bash
  if (
    /^(php artisan|cargo |rustup |go (?:run|test|build|mod|get|install|tool|env|version)\b|composer |npm |npx |cd |mkdir |curl |wget |sail |laravel |cp |mv |cat |echo |sudo |apt|brew |forge |git |docker |\.\/|pip |yarn )/.test(
      firstLine,
    )
  ) {
    return 'shell';
  }

  // ENV
  if (/^[A-Z][A-Z0-9_]+=/.test(firstLine)) {
    return 'ini';
  }

  // Blade
  if (
    /^(@extends|@section|@yield|@include|@component|@props|@if|@foreach|@for|@while|@switch|@unless|@push|@slot|@can|@cannot|@auth|@guest|@env|@production|<x-)/.test(
      firstLine,
    )
  ) {
    return 'blade';
  }

  // Blade ({{ }} pattern in first few lines)
  const firstFewLines = trimmed.split('\n').slice(0, 5).join('\n');
  if (firstFewLines.includes('{{') && firstFewLines.includes('}}') && firstFewLines.includes('<')) {
    return 'blade';
  }

  // HTML/XML
  if (/^(<\?xml|<!DOCTYPE|<html|<head|<body|<div|<form|<table|<ul|<ol|<p|<a|<span|<img|<link|<meta|<style|<script)/.test(firstLine)) {
    return 'html';
  }

  // JSON
  if (/^[\[{]/.test(firstLine) && /"/.test(trimmed.slice(0, 200))) {
    return 'json';
  }

  // SQL
  if (
    /^(CREATE |ALTER |SELECT |INSERT |UPDATE |DELETE |DROP |GRANT |REVOKE |TRUNCATE |EXPLAIN )/i.test(
      firstLine,
    )
  ) {
    return 'sql';
  }

  // Nginx
  if (/^(server\s*\{|location\s)/.test(firstLine)) {
    return 'nginx';
  }

  // INI (section header)
  if (/^\[[\w.-]+\]/.test(firstLine)) {
    return 'ini';
  }

  // YAML (key: value, but not PHP-like)
  if (
    /^\w[\w.-]*\s*:(?:\s|$)/.test(firstLine) &&
    !firstLine.includes('$') &&
    !firstLine.includes('->') &&
    !firstLine.includes('(')
  ) {
    return 'yaml';
  }

  return framework;
}

const LANG_ALIASES: Record<string, string> = {
  blade: 'markup',
};

export default function autoLanguagePlugin({framework}: {framework: string}): Transformer<Root> {
  return (tree) => {
    visit(tree, 'code', (node: Code) => {
      if (!node.lang && node.value) {
        const detected = detectLanguage(node.value, framework);
        if (detected) {
          node.lang = detected;
        }
      }
      if (node.lang && LANG_ALIASES[node.lang]) {
        node.lang = LANG_ALIASES[node.lang];
      }
    });
  };
}
