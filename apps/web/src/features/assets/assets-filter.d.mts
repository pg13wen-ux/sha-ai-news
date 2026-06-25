import type { AssetFilters, AssetItem, AssetSort } from "./assets-types";

export function filterAssets(assets: AssetItem[], filters: AssetFilters): AssetItem[];

export function sortAssets(assets: AssetItem[], sortBy: AssetSort): AssetItem[];
