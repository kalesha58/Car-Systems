import apiClient from './apiClient';

/** Which product kinds a brand is offered for. No group = general (parts, oils, tyres…). */
export type ProductBrandGroup = 'general' | 'helmet' | 'riding_gear';

export const PRODUCT_BRAND_GROUP_OPTIONS: Array<{ value: ProductBrandGroup; label: string }> = [
  { value: 'general', label: 'Spare parts & accessories' },
  { value: 'helmet', label: 'Helmets' },
  { value: 'riding_gear', label: 'Riding gear' },
];

export interface IProductBrand {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  sortOrder: number;
  groups?: ProductBrandGroup[];
  products?: number;
  createdAt: string;
}

export interface IProductBrandListResponse {
  productBrands: IProductBrand[];
}

export interface ICreateProductBrandPayload {
  name: string;
  status?: 'active' | 'inactive';
  sortOrder?: number;
  groups?: ProductBrandGroup[];
}

export interface IUpdateProductBrandPayload {
  name?: string;
  status?: 'active' | 'inactive';
  sortOrder?: number;
  groups?: ProductBrandGroup[];
}

export const getProductBrands = async (params?: {
  search?: string;
  status?: string;
}): Promise<IProductBrandListResponse> => {
  const response = await apiClient.get<IProductBrandListResponse>('/admin/product-brands', { params });
  return response.data;
};

export const createProductBrand = async (payload: ICreateProductBrandPayload): Promise<IProductBrand> => {
  const response = await apiClient.post<IProductBrand>('/admin/product-brands', payload);
  return response.data;
};

export const updateProductBrand = async (
  id: string,
  payload: IUpdateProductBrandPayload,
): Promise<IProductBrand> => {
  const response = await apiClient.put<IProductBrand>(`/admin/product-brands/${id}`, payload);
  return response.data;
};

export const deleteProductBrand = async (id: string): Promise<{ success: boolean; message: string }> => {
  const response = await apiClient.delete<{ success: boolean; message: string }>(
    `/admin/product-brands/${id}`,
  );
  return response.data;
};
