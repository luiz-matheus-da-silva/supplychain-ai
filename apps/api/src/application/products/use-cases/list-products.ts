import type {
    ProductFilters,
    PaginatedProducts,
  } from '../models/product.types.js';
  
  import type { ProductsRepository } from '../ports/products.repository.js';
  
  export class ListProducts {
    constructor(private readonly repository: ProductsRepository) {}
  
    async execute(filters: ProductFilters): Promise<PaginatedProducts> {
      return this.repository.list(filters);
    }
  }