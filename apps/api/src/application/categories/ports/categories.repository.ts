import type { CategoryFilters, PaginatedCategories } from '../models/category.types.js';

export interface CategoriesRepository {
  list(filters: CategoryFilters): Promise<PaginatedCategories>;
}
