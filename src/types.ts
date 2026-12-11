export type Prompt = {
  id: string;
  title: string;
  body: string;
  description: string;
  category: string;
  tags: string[];
  model: string;
  sources: string[];
  createdAt: string;
  own: boolean;
  versions: { body: string; date: string }[];
};
export type Collection = {
  id: string;
  name: string;
  description: string;
  ids: string[];
};
export type Settings = {
  provider: string;
  model: string;
  baseUrl: string;
  mode: "subscription" | "api";
};
export type Store = {
  custom: Prompt[];
  favorites: string[];
  collections: Collection[];
  hidden: string[];
  usage: Record<string, number>;
  settings: Settings;
};
