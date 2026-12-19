export type ServiceCategoryKey =
  | 'sedan_comfort'
  | 'suv_premium'
  | 'mini_van'
  | 'mini_van_premium'
  | 'van';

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
  pickupCity?: string;
  dropoffCity?: string;
  returnPickupCity?: string;
  returnDropoffCity?: string;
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
  requiresCapacityReview?: boolean;
  outboundPricingType?: 'fixed' | 'quote_required';
  outboundPrice?: number | null;
  assignedVehicleModel?: string;
  assignedFleetVehicleId?: string;
  assignedVehiclePlate?: string;
  assignedDriverName?: string;
  assignedDriverId?: string | null;
  assignmentStatus?: 'unassigned' | 'partial' | 'assigned';
  /** Monotonic event revision used for atomic, retry-safe operational notifications. */
  notificationRevision?: number;
  // Structured flight details for outbound and return airport transfers.
  airline?: string;
  flightNumber?: string;
  actualArrivalTime?: string;
  // Older documents may still carry these; the form no longer collects them.
  returnAirline?: string;
  returnFlightNumber?: string;
  returnActualArrivalTime?: string;
  // Structured return leg; optional to keep older booking documents compatible.
  hasReturnTrip?: boolean;
  returnPickupLocation?: string;
  returnDropoffLocation?: string;
  returnPickupDateTime?: string;
  returnServiceCategory?: ServiceCategoryKey;
  returnServiceCategoryLabel?: string;
  returnEstimatedPrice?: number | null;
  returnPrice?: number | null;
  returnPricingType?: 'fixed' | 'quote_required';
}

export interface BookingOperation {
  bookingId: string;
  assignedFleetVehicleId: string;
  assignedVehicleModel: string;
  assignedVehiclePlate: string;
  assignedDriverId: string;
  assignedDriverName: string;
  assignmentStatus: 'unassigned' | 'partial' | 'assigned';
  assignedByUid: string;
  assignedByEmail: string;
  assignmentUpdatedAt: string;
}

export interface FleetVehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  color: string;
  plateNumber: string;
  category: string;
  passengers: number;
  luggage: number;
  status: 'available' | 'assigned' | 'maintenance' | 'inactive';
  notes?: string;
  createdAt: string;
  updatedAt: string;
  assignedBookingId?: string;
  lastReleasedBookingId?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  vehicleAssigned: string;
  status: 'available' | 'assigned' | 'on_trip' | 'offline';
  assignedBookingId?: string;
  lastReleasedBookingId?: string;
}

export type NotificationCategory = 'general' | 'booking' | 'offer' | 'service_update';
export type NotificationType =
  | 'booking_status'
  | 'assignment_confirmed'
  | 'admin_message'
  | 'operational_alert';
export type NotificationTargetScope = 'single_user' | 'group' | 'all_users' | 'booking_event';
export type NotificationRouteTarget = 'my-bookings' | 'profile';

export interface UserNotification {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  type?: NotificationType;
  createdAt: string;
  senderUid: string;
  isRead: boolean;
  openedAt?: string | null;
  readAt?: string | null;
  campaignId?: string;
  bookingId?: string;
  targetRoute?: NotificationRouteTarget;
  dedupeKey?: string;
  targetScope?: NotificationTargetScope;
}

export interface NotificationCampaign {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  type: NotificationType;
  targetScope: 'single_user' | 'group' | 'all_users';
  senderUid: string;
  senderEmail: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignDelivery {
  campaignId: string;
  recipientUid: string;
  recipientName: string;
  status: 'sent' | 'failed';
  sentAt: string;
  isRead: boolean;
  openedAt?: string | null;
  readAt?: string | null;
}
