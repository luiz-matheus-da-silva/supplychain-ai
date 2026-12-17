import type {
    ProductFilters,
    PaginatedProducts,
  } from '../models/product.types.js';
  
  export interface ProductsRepository {
    list(filters: ProductFilters): Promise<PaginatedProducts>;
  }