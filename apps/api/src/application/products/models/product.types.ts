export interface ProductFilters {
    page: number;
    limit: number;
    search?: string;
    category?: string;
  }
  
  export interface ProductListItem {
    productId: string;
    categoryName: string | null;
    categoryNameEnglish: string | null;
    nameLength: number | null;
    descriptionLength: number | null;
    photosQuantity: number | null;
    weightG: number | null;
    lengthCm: number | null;
    heightCm: number | null;
    widthCm: number | null;
  }
  
  export interface PaginatedProducts {
    data: ProductListItem[];
    pagination: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
    };
  }