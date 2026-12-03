import {resource, type Product} from './types';

const docs = 'https://laravel.com/inertia/docs/';

export const inertia: Product = {
  name: 'Inertia',
  title: ['즐겨 쓰는 백엔드로\n모던 프런트엔드를 만드세요.', '使い慣れたバックエンドで、\nモダンなフロントエンドを。'],
  description: ['서버에서 라우팅하는 React·Vue·Svelte 싱글 페이지 앱을 만드세요.\nLaravel을 위해 설계했으며 다른 백엔드에도 연결할 수 있습니다. 별도 API는 필요 없습니다.', 'サーバー側でルーティングする React、Vue、Svelte の SPA を構築。\nLaravel 向けに設計され、ほかのバックエンドでも動作します。別途 API は不要です。'],
  introduction: ['컨트롤러에서 페이지를 반환하세요.', 'コントローラーからページを返す。'],
  summary: ['Inertia는 컨트롤러와 프런트엔드 컴포넌트를 직접 연결합니다. 서버에서 경로와 데이터를 관리하고 클라이언트에서 부드럽게 화면을 전환합니다.', 'Inertia はコントローラーとフロントエンドのコンポーネントを直接つなぎます。ルートとデータはサーバーで管理し、画面はクライアントで切り替えます。'],
  sections: [
    {
      id: 'inertia-routing', label: ['라우팅', 'ルーティング'], title: ['라우팅은 서버에서 처리합니다.', 'ルーティングはサーバーに。'],
      description: ['라우트와 미들웨어가 요청을 처리하면 컨트롤러가 페이지 이름과 props를 반환합니다. Inertia가 해당 컴포넌트를 렌더링합니다.', 'ルートとミドルウェアがリクエストを処理し、コントローラーがページ名と props を返します。Inertia が対応するコンポーネントを描画します。'],
      examples: [{file: 'UsersController.php', code: "return Inertia::render('users', [\n    'users' => User::orderBy('name')->get(),\n]);"}],
      resources: [resource('라우팅 문서', 'ルーティングの解説', docs + 'routing')],
    },
    {
      id: 'inertia-backends', label: ['백엔드', 'バックエンド'], title: ['지금 쓰는 백엔드와 연결하세요.', '今のバックエンドをそのまま利用。'],
      description: ['Laravel Rust와 Go에는 Inertia가 내장되어 있습니다. Laravel PHP·Rails·Django 등에서는 어댑터를 설치합니다.', 'Laravel Rust と Go には Inertia が組み込まれています。Laravel PHP、Rails、Django などではアダプターを導入します。'],
      examples: [{file: 'composer.json', code: 'composer require inertiajs/inertia-laravel'}, {file: 'Gemfile', code: "gem 'inertia_rails'"}, {file: 'requirements.txt', code: 'inertia-django'}],
      resources: [resource('Laravel Rust', 'Laravel Rust', '/rust'), resource('Laravel Go', 'Laravel Go', '/go'), resource('Laravel PHP', 'Laravel PHP', '/php')],
    },
    {
      id: 'inertia-frontends', label: ['프런트엔드', 'フロントエンド'], title: ['React, Vue, Svelte 중에서 선택하세요.', 'React、Vue、Svelte から選択。'],
      description: ['서버에서 받은 props와 각 프레임워크의 Link 컴포넌트로 페이지를 구성합니다. 아래 탭에서 같은 링크를 사용하는 방식을 비교하세요.', 'サーバーから受け取った props と各フレームワークの Link でページを構成します。タブで同じリンクの書き方を比較できます。'],
      examples: [
        {file: 'React', code: 'import { Link } from "@inertiajs/react";\n\nexport default function Profile({ user }) {\n    return <Link href={"/users/" + user.id}>{user.name}</Link>;\n}'},
        {file: 'Vue', code: '<script setup>\nimport { Link } from "@inertiajs/vue3";\ndefineProps(["user"]);\n</script>\n\n<template>\n  <Link :href="\'/users/\' + user.id">{{ user.name }}</Link>\n</template>'},
        {file: 'Svelte', code: '<script>\n  import { Link } from "@inertiajs/svelte";\n  let { user } = $props();\n</script>\n\n<Link href={"/users/" + user.id}>{user.name}</Link>'},
      ],
    },
    {
      id: 'inertia-forms', label: ['폼', 'フォーム'], title: ['폼 상태와 오류를 한곳에서.', 'フォームの状態とエラーをまとめて管理。'],
      description: ['Form 컴포넌트가 제출 상태와 파일 업로드 진행률, 서버 검증 오류를 전달합니다.', 'Form コンポーネントから送信状態、アップロードの進捗、サーバーの検証エラーを取得できます。'],
      examples: [{file: 'CreateUser.tsx', code: '<Form action="/users" method="post">\n  {({ errors, processing }) => <>\n    <input name="name" />\n    <p>{errors.name}</p>\n    <button disabled={processing}>Save</button>\n  </>}\n</Form>'}],
    },
    {
      id: 'inertia-ssr', label: ['SSR', 'SSR'], title: ['첫 요청에 완성된 HTML을 보냅니다.', '最初のリクエストで HTML を返す。'],
      description: ['서버에서 페이지를 먼저 렌더링하면 방문자와 크롤러가 본문을 바로 읽을 수 있습니다. 브라우저가 JavaScript를 실행하면 SPA의 상호작용이 이어집니다.', 'サーバーで描画した本文は、訪問者やクローラーがすぐに読めます。ブラウザーで JavaScript が読み込まれると SPA として操作できます。'],
      resources: [resource('서버 사이드 렌더링', 'サーバーサイドレンダリング', docs + 'server-side-rendering')],
    },
    {
      id: 'inertia-deferred', label: ['지연 props', '遅延 props'], title: ['먼저 화면을 보여주고 나머지 데이터를 불러오세요.', 'ページを先に表示し、残りのデータをあとで取得。'],
      description: ['느린 쿼리를 지연 prop으로 지정하면 첫 렌더링을 기다리게 하지 않습니다. 페이지가 열린 뒤 해당 prop을 별도로 요청합니다.', '時間のかかるクエリを遅延 prop にすると、最初の描画を待たせず、ページ表示後に必要なデータを取得できます。'],
      examples: [{file: 'TripController.php', code: "return Inertia::render('trip', [\n    'trip' => $trip->only('id', 'name'),\n    'contacts' => Inertia::defer(fn () => $trip->contacts),\n]);"}],
    },
    {
      id: 'inertia-infinite', label: ['무한 스크롤', '無限スクロール'], title: ['스크롤에 맞춰 다음 페이지를 불러옵니다.', 'スクロールに合わせて次のページを読み込む。'],
      description: ['서버에서는 페이지 단위의 데이터를 반환하고 클라이언트의 InfiniteScroll이 결과를 이어 붙입니다.', 'サーバーがページ分割したデータを返し、クライアントの InfiniteScroll が続きを表示します。'],
      examples: [{file: 'FlightController.php', code: "return Inertia::render('flights', [\n    'flights' => Inertia::scroll(fn () => Flight::paginate()),\n]);"}],
    },
    {
      id: 'inertia-features', label: ['기본 기능', '標準機能'], title: ['탐색과 데이터 갱신에 필요한 도구.', 'ナビゲーションとデータ更新のツール。'],
      description: ['바뀐 props만 다시 읽고, 다음 페이지를 미리 불러오거나, 서버 이벤트에 맞춰 데이터를 갱신할 수 있습니다.', '必要な props だけ再取得し、次のページを先読みしたり、サーバーのイベントに合わせてデータを更新したりできます。'],
      resources: [
        resource('부분 새로고침', '部分リロード', docs + 'partial-reloads'), resource('공유 데이터', '共有データ', docs + 'shared-data'),
        resource('라이브 props', 'ライブ props', docs + 'live-props'), resource('폴링', 'ポーリング', docs + 'polling'), resource('프리페치', 'プリフェッチ', docs + 'prefetching'),
      ],
    },
  ],
};
