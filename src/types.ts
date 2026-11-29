export type ServiceCategoryKey =
  | 'sedan_comfort'
  | 'suv_premium'
  | 'mini_van'
  | 'mini_van_premium'
  | 'van'
  | 'luxury';

export interface Service {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  category: string;
  basePrice: number;
  imageUrl: string;
  popular: boolean;
}

export interface Vehicle {
  id: string;
  nameAr: string;
  nameEn: string;
  category: string;
  passengers: number;
  luggage: number;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl: string;
  features: string[];
}

export interface PricingRule {
  id: string;
  serviceId: string;
  vehicleCategoryId: string;
  routeName: string;
  baseRate: number;
  notes: string;
  // Structured Trip-Based Pricing fields
  origin?: string;
  destination?: string;
  sedanPrice?: number | null;
  suvPrice?: number | null;
  miniVanPrice?: number | null;
  miniVanPremiumPrice?: number | null;
  vanPrice?: number | null;
  luxuryPrice?: number | null;
  isActive?: boolean;
  bidirectional?: boolean;
}

export type BookingStatus =
  | 'pending_review'
  | 'quote_provided'
  | 'pending_customer_approval'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'cash_collected';

export interface Booking {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  serviceId: string;
  serviceName: string;
  vehicleCategoryId: string;
  pickupLocation: string;
  dropoffLocation: string;
  pickupDateTime: string;
  passengersCount: number;
  luggageCount: number;
  notes: string;
  status: BookingStatus;
  estimatedPrice: number | null;
  finalAgreedPrice?: number;
  priceNotes?: string;
  paymentStatus: PaymentStatus;
  adminNotes?: string;
  createdAt: string;
  // Trip-based & Internal Operational Assignment fields
  serviceCategory?: ServiceCategoryKey;
  serviceCategoryLabel?: string;
  pricingType?: 'fixed' | 'quote_required';
  assignedVehicleModel?: string;
  assignedDriverName?: string;
  assignmentStatus?: 'unassigned' | 'assigned';
  // Split Outbound / Return & Capacity Review fields
  hasReturnTrip?: boolean;
  outboundPrice?: number | null;
  outboundPricingType?: 'fixed' | 'quote_required';
  returnPrice?: number | null;
  returnPricingType?: 'fixed' | 'quote_required' | null;
  returnPickupLocation?: string;
  returnDropoffLocation?: string;
  returnPickupDateTime?: string;
  returnAirline?: string;
  returnFlightNumber?: string;
  returnActualArrivalTime?: string;
  returnServiceCategory?: ServiceCategoryKey | null;
  returnServiceCategoryLabel?: string;
  requiresCapacityReview?: boolean;
  requiresPriceReview?: boolean;
  outboundQuoteReason?: string | null;
  returnQuoteReason?: string | null;
  tripType?: string;
  airline?: string;
  flightNumber?: string;
  actualArrivalTime?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  vehicleAssigned: string;
  status: 'available' | 'on_trip' | 'offline';
}

export type AuditEntityType = 'booking' | 'pricingRule' | 'driver' | 'vehicle';

export interface AuditLog {
  id: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  adminUid: string;
  adminEmail: string;
  summary: string;
  details?: string;
  createdAt: string;
}

