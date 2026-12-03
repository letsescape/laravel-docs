import type {CodeGroup} from '@site/src/components/AiLanding/CodeExplorer';

export const mcpExamples: CodeGroup[] = [
  {
    label: ["서버","サーバー"],
    files: [
      {
        name: 'Flightio.php',
        code: String.raw`namespace App\Mcp\Servers;

use App\Mcp\Prompts\Inspiration;
use App\Mcp\Resources\Itinerary;
use App\Mcp\Tools\Book;
use App\Mcp\Tools\Search;
use Laravel\Mcp\Server;

class Flightio extends Server
{
    protected array $tools = [Search::class, Book::class];

    protected array $resources = [Itinerary::class];

    protected array $prompts = [Inspiration::class];
}`,
      },
      {
        name: 'routes/ai.php',
        code: String.raw`use App\Mcp\Servers\Flightio;
use Laravel\Mcp\Facades\Mcp;

Mcp::oauthRoutes();

Mcp::web('/mcp', Flightio::class)
    ->middleware('auth:api');`,
      },
    ],
  },
  {
    label: ["도구","ツール"],
    files: [
      {
        name: 'Book.php',
        code: String.raw`namespace App\Mcp\Tools;

use App\Actions\BookFlightForUser;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Tool;

class Book extends Tool
{
    public function schema(JsonSchema $schema): array
    {
        return ['flight' => $schema->string()->required()];
    }

    public function handle(Request $request, BookFlightForUser $book): Response
    {
        $input = $request->validate(['flight' => ['required', 'string']]);

        if (! $request->user()) {
            return Response::error('Sign in to book a flight.');
        }

        $booking = $book->run($request->user(), $input['flight']);

        return Response::text($booking->reference);
    }
}`,
      },
      {
        name: 'Search.php',
        code: String.raw`namespace App\Mcp\Tools;

use App\Actions\SearchFlights;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Tool;

class Search extends Tool
{
    public function schema(JsonSchema $schema): array
    {
        return ['destination' => $schema->string()->required()];
    }

    public function handle(Request $request, SearchFlights $search): Response
    {
        $input = $request->validate(['destination' => ['required', 'string']]);
        $flights = $search->to($input['destination']);

        return Response::text($flights->toJson());
    }
}`,
      },
    ],
  },
  {
    label: ["프롬프트","プロンプト"],
    files: [
      {
        name: 'Inspiration.php',
        code: String.raw`namespace App\Mcp\Prompts;

use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Prompt;

class Inspiration extends Prompt
{
    public function handle(): Response
    {
        return Response::text(
            'Help me choose a destination. Start by asking about my budget, dates, and interests.'
        );
    }
}`,
      },
    ],
  },
  {
    label: ["리소스","リソース"],
    files: [
      {
        name: 'Itinerary.php',
        code: String.raw`namespace App\Mcp\Resources;

use App\Actions\BuildItinerary;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Resource;

class Itinerary extends Resource
{
    public function handle(Request $request, BuildItinerary $build): Response
    {
        $traveler = $request->user();

        if (! $traveler) {
            return Response::error('Sign in to read your itinerary.');
        }

        return Response::text($build->forUser($traveler)->toJson());
    }
}`,
      },
    ],
  },
  {
    label: ["테스트","テスト"],
    files: [
      {
        name: 'BookTest.php',
        code: String.raw`use App\Mcp\Servers\Flightio;
use App\Mcp\Tools\Book;
use App\Models\User;

test('a traveler must supply a flight number', function () {
    $traveler = User::factory()->create();

    $response = Flightio::actingAs($traveler)->tool(Book::class, []);

    $response->assertHasErrors();
});`,
      },
    ],
  },
];
