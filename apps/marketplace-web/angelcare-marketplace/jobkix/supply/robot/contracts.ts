import core from "./recipe.cjs";
export type Data = Record<string, unknown>;
export type RecipeRow = {
  id: string;
  type: string;
  parent: string | null;
  position: number;
  data: Data;
};
export type Recipe = { schema: string; key: string; rows: RecipeRow[] };
export type Problem = {
  code: string;
  message: string;
  id?: string;
  row?: number;
  column?: string;
};
export const registry = core.registry;
export const record = core.record as (v: unknown) => Data;
export const str = core.str as (v: unknown) => string;
export const keyPattern = core.keyPattern;
export const RobotError = core.RobotError;
export const canonical = core.canonical as (v: unknown) => string;
export const publicUrl = core.publicUrl as (v: unknown) => boolean;
export const defaults = core.defaults as () => Data;
export const settings = core.settings as (
  v: unknown,
  partial?: boolean,
) => Data;
export const metadata = core.metadata as (r: Recipe) => Data;
export const children = core.children as (
  r: Recipe,
  parent: string | null,
) => RecipeRow[];
export const validateRecipe = core.validateRecipe as (r: unknown) => {
  recipe: Recipe;
  issues: Problem[];
};
export const requireRecipe = core.requireRecipe as (r: unknown) => Recipe;
export const bindVariables = core.bindVariables as (
  r: Recipe,
  v: unknown,
) => Data;
export const exampleRecipe = core.exampleRecipe as () => Recipe;
