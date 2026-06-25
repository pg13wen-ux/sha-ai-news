import type { Product, ProductFilters, ProductSort } from "./products-types";

export function filterProducts(products: Product[], filters: ProductFilters): Product[];

export function sortProducts(products: Product[], sortBy: ProductSort): Product[];
