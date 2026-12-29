export type Supplier = 'Supplier A' | 'Supplier B';
export interface Hotel { hotelId: string; name: string; price: number; supplier: Supplier }
export interface SearchInput { city: string; checkIn: string; checkOut: string }
export interface SupplierRequest extends SearchInput { supplier: Supplier }
