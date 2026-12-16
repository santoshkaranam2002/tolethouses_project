export type CategoryKey = 'to-let' | 'rental-house' | 'individual-house' | 'flat-apartment' | 'service-apartment';
export type UserRole = 'agent' | 'admin';
export type PropertyStatus = 'Available' | 'On Hold' | 'Booked' | 'Rented' | 'Unavailable' | 'Withdrawn';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type PropertyView = 'pending' | 'live' | 'booked' | 'rented' | 'hold' | 'unavailable' | 'withdrawn' | 'rejected' | 'expired';
export type EnquiryStatus = 'New' | 'Contacted' | 'Visit Scheduled' | 'Negotiating' | 'Booked' | 'Rented' | 'Closed';
export type VisitStatus = 'Scheduled' | 'Completed' | 'Cancelled' | 'No Show';
export type BookingStatus = 'Requested' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface Category { key: CategoryKey; label: string; short: string; blurb: string; count: number; }
export interface City { id: number; name: string; state: string; tagline: string; active: boolean; areas: string[]; propertyCount: number; }

export interface Meta {
  categories: Category[];
  cities: City[];
  furnishing: string[];
  amenities: string[];
  statuses: PropertyStatus[];
  approvals: ApprovalStatus[];
  enquiryStatuses: EnquiryStatus[];
  visitStatuses: VisitStatus[];
  bookingStatuses: BookingStatus[];
  priceRange: { min: number; max: number };
  totalListings: number;
}

export interface Property {
  id: number;
  title: string;
  category: CategoryKey;
  categoryLabel: string;
  price: number;
  priceUnit: string;
  location: string;
  city: string;
  beds: number;
  baths: number;
  area: number;
  floor: string;
  furnishing: string;
  amenities: string[];
  status: PropertyStatus;
  approved: boolean;
  approvalStatus: ApprovalStatus;
  rejectionReason: string;
  expired: boolean;
  expiresOn: string;
  live: boolean;
  view: PropertyView;
  statusChangedOn: string;
  agentId: number;
  agentName: string;
  landlordName: string;
  landlordPhone: string;
  history: HistoryEntry[];
  distanceKm?: number | null;
  featured: boolean;
  ownerId: number;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  description: string;
  images: string[];
  latitude: number | null;
  longitude: number | null;
  createdDate: string;
}

export interface HistoryEntry { date: string; byId: number | null; byName: string; action: string; from: string; to: string; note: string; }

export interface EnquiryNote { date: string; byName: string; text: string; }

export interface Enquiry {
  id: number; propertyId: number; customerId: number | null; name: string; phone: string; message: string;
  date: string; status: EnquiryStatus; agentId: number; agentName: string; visitDate: string;
  offeredRent: number | null; agreedRent: number | null; notes: EnquiryNote[];
  propertyTitle: string; propertySeed: string; propertyImage: string; propertyCity: string; propertyLocation: string;
  propertyPrice: number; propertyStatus: string; landlordName: string; landlordPhone: string;
}

export interface Visit {
  id: number; enquiryId: number; propertyId: number; agentId: number; agentName: string; name: string; phone: string;
  scheduledFor: string; status: VisitStatus; note: string; createdDate: string;
  propertyTitle: string; propertyCity: string; propertyLocation: string;
}

export interface Booking {
  id: number; enquiryId: number; propertyId: number; agentId: number; agentName: string; name: string; phone: string;
  rent: number; advance: number | null; moveInDate: string; status: BookingStatus; note: string; createdDate: string;
  propertyTitle: string; propertyCity: string; propertyLocation: string; propertyStatus: string;
}

export interface AppNotification { id: number; kind: string; title: string; message: string; link: string; read: boolean; created: string; }

export interface AgentPerformance {
  id: number; name: string; email: string; phone: string; active: boolean; createdDate: string;
  properties: number; pending: number; approved: number; rejected: number; live: number; rented: number; booked: number;
  enquiries: number; newEnquiries: number; visits: number; bookings: number; confirmedBookings: number; lastActivity: string;
}

export interface AppUser { id: number; name: string; email: string; phone: string; role: UserRole; active: boolean; createdDate: string; propertyCount?: number; liveCount?: number; }
export interface Session extends AppUser { token: string; }

export interface Paged<T> { items: T[]; total: number; page: number; pages: number; pageSize: number; }

export interface SearchFilters {
  q?: string; category?: string; city?: string; area?: string;
  minPrice?: string; maxPrice?: string; beds?: string; furnishing?: string; sort?: string; page?: string;
  lat?: string; lng?: string; radius?: string;
}

export type AgreementStatus = 'Pending Review' | 'Rejected' | 'Approved' | 'Accepted' | 'Cancelled';
export interface AgreementLogEntry { date: string; byName: string; action: string; note: string; }
export interface Agreement {
  id: number; reference: string; bookingId: number; bookingStatus: string; enquiryId: number; propertyId: number; agentId: number; agentName: string;
  propertyTitle: string; propertyCity: string; propertyLocation: string;
  customerName: string; customerPhone: string; customerEmail: string;
  rent: number; advance: number; durationMonths: number; startDate: string; maintenance: number; noticeDays: number; termsNote: string;
  status: AgreementStatus; version: number; rejectionReason: string; originalName: string; fileSize: number; hasFinal: boolean;
  reviewedByName: string; reviewedAt: string; approvedAt: string; sharedAt: string; linkActive: boolean; linkExpires: string;
  acceptedAt: string; acceptedName: string; downloadCount: number; createdDate: string; updatedDate: string; history: AgreementLogEntry[];
}
export interface AgreementShare { token: string; expires: string; emailSent: boolean; agreement: Agreement; }
/** What a customer sees after opening the private link and entering the last 4 phone digits. */
export interface PublicAgreement {
  reference: string; status: AgreementStatus; customerName: string; propertyTitle: string; location: string; city: string;
  rent: number; advance: number; durationMonths: number; startDate: string; maintenance: number; noticeDays: number; termsNote: string;
  agentName: string; agentPhone: string; approvedAt: string; acceptedAt: string; acceptedName: string; expires: string;
}
