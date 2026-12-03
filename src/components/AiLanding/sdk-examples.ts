import type {CodeGroup} from './CodeExplorer';

export const agents: CodeGroup[] = [
  {
    label: ['프롬프트', 'プロンプト'],
    files: [
      {
        name: 'api.php',
        code: String.raw`use App\Ai\Agents\SalesCoach;
use Illuminate\Http\Request;

Route::post('/coach', function (Request $request) {
    $response = (new SalesCoach)
        ->prompt('Analyze this sales transcript...', attachments: [
            $request->file('transcript'),
        ]);

    return [
        'analysis' => (string) $response,
    ];
});
`,
      },
      {
        name: 'SalesCoach.php',
        code: String.raw`namespace App\Ai\Agents;

use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Promptable;
use Stringable;

class SalesCoach implements Agent
{
    use Promptable;

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): Stringable|string
    {
        return 'You are a sales coach, analyzing transcripts and providing feedback.';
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

use App\Models\History;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Promptable;

class ConversationalAgent implements Agent, Conversational
{
    use Promptable;

    /**
     * Get the list of messages comprising the conversation so far.
     */
    public function messages(): iterable
    {
        return History::where('user_id', $this->user->id)
            ->latest()
            ->limit(50)
            ->get()
            ->reverse()
            ->map(function ($message) {
                return new Message($message->role, $message->content);
            })->all();
    }
}
`,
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

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): string
    {
        return 'You are a sales coach...';
    }
}
`,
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
    /**
     * Get the description of the tool's purpose.
     */
    public function description(): Stringable|string
    {
        return 'This tool may be used to generate cryptographically secure random numbers.';
    }

    /**
     * Execute the tool.
     */
    public function handle(Request $request): Stringable|string
    {
        return (string) random_int($request['min'], $request['max']);
    }

    /**
     * Get the tool's schema definition.
     */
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
use Laravel\Ai\Providers\Tools\WebSearch;
use Laravel\Ai\Providers\Tools\WebFetch;
use Laravel\Ai\Providers\Tools\FileSearch;

class SalesCoach implements Agent, HasTools
{
    use Promptable;

    // ...

    public function tools(): iterable
    {
        return [
            new WebSearch,
            new WebFetch,
            new FileSearch(stores: ['store_id']),
        ];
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

    // ...

    /**
     * Get the agent's structured output schema definition.
     */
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
use Laravel\Ai\Responses\StreamedAgentResponse;

Route::get('/coach', function () {
    return (new SalesCoach)
        ->stream('Analyze this sales transcript...')
        ->then(function (StreamedAgentResponse $response) {
            // $response->text, $response->events, $response->usage...
        });
});
`,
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
use Laravel\Ai\Responses\AgentResponse;

Route::post('/coach', function (Request $request) {
    (new SalesCoach)
        ->queue($request->input('transcript'))
        ->then(function (AgentResponse $response) {
            // ...
        })
        ->catch(function (Throwable $e) {
            // ...
        });

    return back();
});
`,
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

export const multimodal: CodeGroup[] = [
  {
    label: ['이미지', '画像'],
    files: [
      {
        name: 'images.php',
        code: String.raw`use Laravel\Ai\Image;
use Laravel\Ai\Files;

$image = Image::of('A donut sitting on the kitchen counter.')
    ->quality('high')
    ->landscape()
    ->timeout(120)
    ->generate();

// Remix images...
$image = Image::of('Update this photo to be in the style of an impressionist painting.')
    ->attachments([
        Files\Image::fromStorage('photo.jpg'),
    ])
    ->landscape()
    ->generate();
`,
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

// Custom voices...
$audio = Audio::of('I love coding with Laravel.')
    ->voice('voice-id-or-name')
    ->generate();

// Custom instructions
$audio = Audio::of('I love coding with Laravel.')
    ->female()
    ->instructions('Said like a pirate.')
    ->generate();
`,
      },
    ],
  },
  {
    label: ['음성 전사', '文字起こし'],
    files: [
      {
        name: 'transcripts.php',
        code: String.raw`use Laravel\Ai\Transcription;
use Laravel\Ai\Responses\TranscriptionResponse;

$transcript = Transcription::fromStorage('audio.mp3')->generate();

// Diarized output...
$transcript = Transcription::fromStorage('audio.mp3')
    ->diarize()
    ->generate();

// Queued transcription...
Transcription::fromStorage('audio.mp3')
    ->queue()
    ->then(function (TranscriptionResponse $transcript) {
        // ...
    });
`,
      },
    ],
  },
  {
    label: ['임베딩', '埋め込み'],
    files: [
      {
        name: 'embeddings.php',
        code: String.raw`use Illuminate\Support\Str;
use Laravel\Ai\Embeddings;

$embeddings = Str::of('Napa Valley has great wine.')->toEmbeddings();
`,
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

$response->first()->document; // "Laravel is a PHP web application framework."
`,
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
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Promptable;
use Laravel\Ai\Providers\Tools\FileSearch;

// Store a file for vectorization...
$response = Document::fromStorage('transcript.pdf', disk: 'local')->put();

// Build a file search agent...
class SalesCoach implements Agent, HasTools
{
    use Promptable;

    // ...

    public function tools(): iterable
    {
        return [
            new FileSearch(stores: ['store_id']),
        ];
    }
}
`,
      },
    ],
  },
];
