import React from 'react';
import {CodeExplorer, type CodeGroup} from './CodeExplorer';

const agents: CodeGroup[] = [
  {
    label: ['프롬프트', 'プロンプト'],
    files: [
      {
        name: 'api.php',
        code: String.raw`use App\Ai\Agents\SalesCoach;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/coach', function (Request $request) {
    return (string) (new SalesCoach)->prompt(
        'Review the attached call transcript.',
        attachments: [$request->file('transcript')],
    );
});`,
      },
      {
        name: 'SalesCoach.php',
        code: String.raw`namespace App\Ai\Agents;

use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent
{
    use Promptable;

    public function instructions(): string
    {
        return 'Help sales teams improve their customer calls.';
    }
}`,
      },
    ],
  },
  {
    label: ['대화 맥락', 'コンテキスト'],
    files: [
      {
        name: 'ConversationalAgent.php',
        code: String.raw`namespace App\Ai\Agents;

use App\Models\User;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Messages\Message;
use Laravel\Ai\Promptable;

class ConversationalAgent implements Agent, Conversational
{
    use Promptable;

    public function __construct(public User $user) {}

    public function instructions(): string
    {
        return 'Use the conversation history when answering.';
    }

    public function messages(): iterable
    {
        return $this->user->history()
            ->latest()
            ->limit(50)
            ->get()
            ->reverse()
            ->map(fn ($message) => new Message(
                $message->role, $message->content,
            ))->all();
    }
}`,
      },
      {
        name: 'RememberingAgent.php',
        code: String.raw`namespace App\Ai\Agents;

use Laravel\Ai\Concerns\RemembersConversations;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Promptable;

class RememberingAgent implements Agent, Conversational
{
    use Promptable, RemembersConversations;

    public function instructions(): string
    {
        return 'Continue the conversation from the saved messages.';
    }
}`,
      },
    ],
  },
  {
    label: ['도구', 'ツール'],
    files: [
      {
        name: 'RandomNumberGenerator.php',
        code: String.raw`namespace App\Ai\Tools;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class RandomNumberGenerator implements Tool
{
    public function description(): Stringable|string
    {
        return 'This tool may be used to generate cryptographically secure random numbers.';
    }

    public function handle(Request $request): Stringable|string
    {
        return (string) random_int($request['min'], $request['max']);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'min' => $schema->integer()->min(0)->required(),
            'max' => $schema->integer()->required(),
        ];
    }
}`,
      },
    ],
  },
  {
    label: ['공급자 도구', 'プロバイダーツール'],
    files: [
      {
        name: 'SalesCoach.php',
        code: String.raw`namespace App\Ai\Agents;

use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Promptable;
use Laravel\Ai\Providers\Tools\FileSearch;
use Laravel\Ai\Providers\Tools\WebSearch;

class SalesCoach implements Agent, HasTools
{
    use Promptable;

    public function instructions(): string
    {
        return 'Cite the material you use in each recommendation.';
    }

    public function tools(): iterable
    {
        return [new WebSearch, new FileSearch(stores: ['handbook'])];
    }
}`,
      },
    ],
  },
  {
    label: ['구조화된 출력', '構造化出力'],
    files: [
      {
        name: 'SalesCoach.php',
        code: String.raw`namespace App\Ai\Agents;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;

class SalesCoach implements Agent, HasStructuredOutput
{
    use Promptable;

    public function instructions(): string
    {
        return 'Score the clarity of the sales conversation.';
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'score' => $schema->integer()->required(),
        ];
    }
}`,
      },
    ],
  },
  {
    label: ['스트리밍', 'ストリーミング'],
    files: [
      {
        name: 'api.php',
        code: String.raw`use App\Ai\Agents\SalesCoach;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/coach', function (Request $request) {
    return (new SalesCoach)
        ->stream($request->string('transcript')->toString())
        ->usingVercelDataProtocol();
});`,
      },
    ],
  },
  {
    label: ['비동기', '非同期'],
    files: [
      {
        name: 'api.php',
        code: String.raw`use App\Ai\Agents\SalesCoach;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Laravel\Ai\Responses\AgentResponse;

Route::post('/coach', function (Request $request) {
    (new SalesCoach)
        ->queue($request->input('transcript'))
        ->then(function (AgentResponse $response) {
            Log::info('Coaching notes are ready.');
        })
        ->catch(function (\Throwable $error) {
            report($error);
        });

    return response()->noContent(202);
});`,
      },
    ],
  },
  {
    label: ['첨부 파일', '添付ファイル'],
    files: [
      {
        name: 'documents.php',
        code: String.raw`use App\Ai\Agents\SalesCoach;
use Laravel\Ai\Files;

$response = (new SalesCoach)->prompt(
    'Analyze the attached sales transcript...',
    attachments: [
        Files\Document::fromStorage('transcript.pdf'), // Attach a document from a filesystem disk...
        Files\Document::fromPath('/home/laravel/transcript.md'), // Attach a document from a local path...
        $request->file('transcript'), // Attach an uploaded file...
    ]
);`,
      },
      {
        name: 'images.php',
        code: String.raw`use App\Ai\Agents\ImageAnalyzer;
use Laravel\Ai\Files;

$response = (new ImageAnalyzer)->prompt(
    'What is in this image?',
    attachments: [
        Files\Image::fromStorage('photo.jpg'), // Attach an image from a filesystem disk...
        Files\Image::fromPath('/home/laravel/photo.jpg'), // Attach an image from a local path...
        $request->file('photo'), // Attach an uploaded file...
    ]
);`,
      },
    ],
  },
];

const multimodal: CodeGroup[] = [
  {
    label: ['이미지', '画像'],
    files: [
      {
        name: 'images.php',
        code: String.raw`use Laravel\Ai\Image;

$image = Image::of('A donut sitting on the kitchen counter')
    ->quality('high')
    ->landscape()
    ->timeout(120)
    ->generate();

$image = Image::of('Update this photo of me to be in the style of an impressionist painting.')
    ->attachments([
        \Laravel\Ai\Files\Image::fromStorage('photo.jpg'),
        // \Laravel\Ai\Files\Image::fromPath('/home/laravel/photo.jpg'),
        // \Laravel\Ai\Files\Image::fromUrl('https://example.com/photo.jpg'),
        // $request->file('photo'),
    ])
    ->landscape()
    ->generate();`,
      },
    ],
  },
  {
    label: ['음성', '音声'],
    files: [
      {
        name: 'audio.php',
        code: String.raw`use Laravel\Ai\Audio;

$audio = Audio::of('I love coding with Laravel.')->generate();

$rawContent = (string) $audio;

$audio = Audio::of('I love coding with Laravel.')
    ->female()
    ->generate();

$audio = Audio::of('I love coding with Laravel.')
    ->voice('voice-id-or-name')
    ->generate();`,
      },
    ],
  },
  {
    label: ['음성 전사', '文字起こし'],
    files: [
      {
        name: 'transcripts.php',
        code: String.raw`use Laravel\Ai\Transcription;

$transcript = Transcription::fromPath('/home/laravel/audio.mp3')->generate();
$transcript = Transcription::fromStorage('audio.mp3')->generate();
$transcript = Transcription::fromUpload($request->file('audio'))->generate();

$transcript = Transcription::fromStorage('audio.mp3')
    ->diarize()
    ->generate();`,
      },
    ],
  },
  {
    label: ['임베딩', '埋め込み'],
    files: [
      {
        name: 'embeddings.php',
        code: String.raw`use Illuminate\Support\Str;

$embeddings = Str::of('Napa Valley has great wine.')->toEmbeddings();`,
      },
    ],
  },
  {
    label: ['재정렬', '再ランキング'],
    files: [
      {
        name: 'reranking.php',
        code: String.raw`use Laravel\Ai\Reranking;

$response = Reranking::of([
    'Django is a Python web framework.',
    'Laravel is a PHP web application framework.',
    'React is a JavaScript library for building user interfaces.',
])->rerank('PHP frameworks');

// Access the top result...
$response->first()->document; // "Laravel is a PHP web application framework."
$response->first()->score;    // 0.95
$response->first()->index;    // 1 (original position)`,
      },
    ],
  },
  {
    label: ['파일 저장소', 'ファイルストア'],
    files: [
      {
        name: 'files.php',
        code: String.raw`use Laravel\Ai\Files\Document;
use Laravel\Ai\Files\Image;

// Store a file from a local path...
$response = Document::fromPath('/home/laravel/document.pdf')->put();
$response = Image::fromPath('/home/laravel/photo.jpg')->put();

// Store a file that is stored on a filesystem disk...
$response = Document::fromStorage('document.pdf', disk: 'local')->put();
$response = Image::fromStorage('photo.jpg', disk: 'local')->put();

// Store a file that is stored on a remote URL...
$response = Document::fromUrl('https://example.com/document.pdf')->put();
$response = Image::fromUrl('https://example.com/photo.jpg')->put();

return $response->id;`,
      },
    ],
  },
];

export function SdkExamples({sectionId, ja}: {sectionId: string; ja: boolean}) {
  return <CodeExplorer groups={sectionId === 'sdk-agents-code' ? agents : multimodal} ja={ja}/>;
}
