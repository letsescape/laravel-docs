export type ProductId = 'php' | 'rust' | 'go' | 'inertia';
export type LocalText = readonly [ko: string, ja: string];

export type Example = {file: string; code: string};
export type Resource = {title: LocalText; href: string};
export type Section = {
  id: string;
  label: LocalText;
  title: LocalText;
  description: LocalText;
  examples?: Example[];
  resources?: Resource[];
};
export type Product = {
  name: string;
  title: LocalText;
  description: LocalText;
  introduction: LocalText;
  summary: LocalText;
  sections: Section[];
};
export type Question = {q: LocalText; a: LocalText};

export function resource(ko: string, ja: string, href: string): Resource {
  return {title: [ko, ja], href};
}
