import type {
    SellerFilters,
    PaginatedSellers,
  } from '../models/seller.types.js';
  
  export interface SellersRepository {
    list(filters: SellerFilters): Promise<PaginatedSellers>;
  }