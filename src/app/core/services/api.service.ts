import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { apiBase } from '../config';
import { Agreement, AgreementShare, AgentPerformance, AppNotification, PublicAgreement, AppUser, Booking, City, Enquiry, Meta, Paged, Property, SearchFilters, Session, Visit } from '../models';

export class ApiError extends Error {
  constructor(message: string, public status = 0) { super(message); }
}

interface Envelope<T> { Message: string; Status: number; Result: T; Total?: number; Page?: number; PageSize?: number; Pages?: number; Counts?: Record<string, number>; Unread?: number; }

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = apiBase();

  private unwrap<T>(source: Observable<Envelope<T>>): Observable<Envelope<T>> {
    return source.pipe(map(env => {
      if (env.Status !== 200) throw new ApiError(typeof env.Result === 'string' ? env.Result : 'Request failed', env.Status);
      return env;
    }));
  }
  private result<T>(source: Observable<Envelope<T>>): Observable<T> {
    return this.unwrap(source).pipe(map(e => e.Result));
  }
  private params(obj: Record<string, unknown>): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined && v !== null && v !== '' && v !== 'all' && v !== 'any') p = p.set(k, String(v));
    }
    return p;
  }

  // ── auth ──
  login(body: { email: string; password: string; role: string }): Observable<Session> {
    return this.result(this.http.post<Envelope<Session>>(`${this.base}/auth_login/`, body));
  }
  signup(body: Record<string, unknown>): Observable<Session> {
    return this.result(this.http.post<Envelope<Session>>(`${this.base}/auth_signup/`, body));
  }

  // ── meta / cities ──
  meta(): Observable<Meta> { return this.result(this.http.get<Envelope<Meta>>(`${this.base}/meta_get/`)); }
  cities(all = false): Observable<City[]> {
    return this.result(this.http.get<Envelope<City[]>>(`${this.base}/city_get/`, { params: this.params({ all: all ? 1 : '' }) }));
  }
  addCity(body: Partial<City>): Observable<City> { return this.result(this.http.post<Envelope<City>>(`${this.base}/city_create/`, body)); }
  updateCity(id: number, body: Partial<City>): Observable<City> { return this.result(this.http.put<Envelope<City>>(`${this.base}/city_update/${id}`, body)); }
  deleteCity(id: number): Observable<string> { return this.result(this.http.delete<Envelope<string>>(`${this.base}/city_delete/${id}`)); }

  // ── properties ──
  properties(filters: SearchFilters & Record<string, unknown> = {}, pageSize = 12): Observable<Paged<Property>> {
    const page = Number(filters.page) || 1;
    return this.unwrap(this.http.get<Envelope<Property[]>>(`${this.base}/property_get/`, {
      params: this.params({ ...filters, page, pageSize })
    })).pipe(map(e => ({ items: e.Result, total: e.Total ?? e.Result.length, page: e.Page ?? 1, pages: e.Pages ?? 1, pageSize: e.PageSize ?? pageSize })));
  }
  propertiesByIds(ids: number[]): Observable<Property[]> {
    return this.result(this.http.get<Envelope<Property[]>>(`${this.base}/property_get/`, { params: this.params({ ids: ids.join(',') }) }));
  }
  property(id: number): Observable<Property> {
    return this.result(this.http.get<Envelope<Property[]>>(`${this.base}/property_get/${id}`)).pipe(map(r => r[0]));
  }
  addProperty(form: FormData): Observable<Property> { return this.result(this.http.post<Envelope<Property>>(`${this.base}/property_create/`, form)); }
  updateProperty(id: number, body: FormData | Record<string, unknown>): Observable<Property> {
    return this.result(this.http.put<Envelope<Property>>(`${this.base}/property_update/${id}`, body));
  }
  deleteProperty(id: number): Observable<string> { return this.result(this.http.delete<Envelope<string>>(`${this.base}/property_delete/${id}`)); }
  /** Staff list (admin: all=1, agent: mine=1) with the tab counts the dashboards need. */
  staffProperties(filters: Record<string, unknown> = {}, pageSize = 10): Observable<Paged<Property> & { counts: Record<string, number> }> {
    const page = Number(filters['page']) || 1;
    return this.unwrap(this.http.get<Envelope<Property[]>>(`${this.base}/property_get/`, { params: this.params({ ...filters, page, pageSize }) }))
      .pipe(map(e => ({ items: e.Result, total: e.Total ?? e.Result.length, page: e.Page ?? 1, pages: e.Pages ?? 1, pageSize: e.PageSize ?? pageSize, counts: e.Counts ?? {} })));
  }
  /** One property with everything the signed-in staff member may see (owner details, history). */
  staffProperty(id: number): Observable<Property> { return this.property(id); }
  reviewProperty(id: number, decision: 'approve' | 'reject', reason = ''): Observable<Property> {
    return this.result(this.http.put<Envelope<Property>>(`${this.base}/property_review/${id}`, { decision, reason }));
  }
  setPropertyStatus(id: number, body: { status?: string; action?: string; note?: string }): Observable<Property> {
    return this.result(this.http.put<Envelope<Property>>(`${this.base}/property_status/${id}`, body));
  }

  // ── enquiries ──
  addEnquiry(body: Record<string, unknown>): Observable<Enquiry> { return this.result(this.http.post<Envelope<Enquiry>>(`${this.base}/enquiry_create/`, body)); }
  enquiries(filters: Record<string, unknown> = {}): Observable<Enquiry[]> {
    return this.result(this.http.get<Envelope<Enquiry[]>>(`${this.base}/enquiry_get/`, { params: this.params(filters) }));
  }
  enquiry(id: number): Observable<Enquiry> { return this.result(this.http.get<Envelope<Enquiry[]>>(`${this.base}/enquiry_get/${id}`, { params: this.params({ _t: Date.now() }) })).pipe(map(r => r[0])); }
  updateEnquiry(id: number, body: Record<string, unknown>): Observable<Enquiry> { return this.result(this.http.put<Envelope<Enquiry>>(`${this.base}/enquiry_update/${id}`, body)); }
  deleteEnquiry(id: number): Observable<string> { return this.result(this.http.delete<Envelope<string>>(`${this.base}/enquiry_delete/${id}`)); }

  // ── visits ──
  visits(filters: Record<string, unknown> = {}): Observable<Visit[]> { return this.result(this.http.get<Envelope<Visit[]>>(`${this.base}/visit_get/`, { params: this.params(filters) })); }
  addVisit(body: { enquiryId: number; scheduledFor: string; note?: string }): Observable<Visit> { return this.result(this.http.post<Envelope<Visit>>(`${this.base}/visit_create/`, body)); }
  updateVisit(id: number, body: Record<string, unknown>): Observable<Visit> { return this.result(this.http.put<Envelope<Visit>>(`${this.base}/visit_update/${id}`, body)); }
  deleteVisit(id: number): Observable<string> { return this.result(this.http.delete<Envelope<string>>(`${this.base}/visit_delete/${id}`)); }

  // ── bookings ──
  bookings(filters: Record<string, unknown> = {}): Observable<Booking[]> { return this.result(this.http.get<Envelope<Booking[]>>(`${this.base}/booking_get/`, { params: this.params(filters) })); }
  addBooking(body: Record<string, unknown>): Observable<Booking> { return this.result(this.http.post<Envelope<Booking>>(`${this.base}/booking_create/`, body)); }
  updateBooking(id: number, body: Record<string, unknown>): Observable<Booking> { return this.result(this.http.put<Envelope<Booking>>(`${this.base}/booking_update/${id}`, body)); }
  deleteBooking(id: number): Observable<string> { return this.result(this.http.delete<Envelope<string>>(`${this.base}/booking_delete/${id}`)); }

  // ── notifications ──
  notifications(): Observable<{ items: AppNotification[]; unread: number }> {
    return this.unwrap(this.http.get<Envelope<AppNotification[]>>(`${this.base}/notification_get/`, { params: this.params({ _t: Date.now() }) }))
      .pipe(map(e => ({ items: e.Result, unread: e.Unread ?? 0 })));
  }
  markRead(id: number): Observable<string> { return this.result(this.http.put<Envelope<string>>(`${this.base}/notification_read/`, { id })); }
  markAllRead(): Observable<string> { return this.result(this.http.put<Envelope<string>>(`${this.base}/notification_read/`, { all: true })); }

  // ── users / stats ──
  users(role?: string): Observable<AppUser[]> {
    return this.result(this.http.get<Envelope<AppUser[]>>(`${this.base}/user_get/`, { params: this.params({ role }) }));
  }
  addAgent(body: { name: string; email: string; phone: string; password: string }): Observable<AppUser> {
    return this.result(this.http.post<Envelope<AppUser>>(`${this.base}/user_create/`, { ...body, role: 'agent' }));
  }
  updateUser(id: number, body: Record<string, unknown>): Observable<AppUser> { return this.result(this.http.put<Envelope<AppUser>>(`${this.base}/user_update/${id}`, body)); }
  agentPerformance(): Observable<AgentPerformance[]> { return this.result(this.http.get<Envelope<AgentPerformance[]>>(`${this.base}/agent_performance/`, { params: this.params({ _t: Date.now() }) })); }
  deleteUser(id: number): Observable<string> { return this.result(this.http.delete<Envelope<string>>(`${this.base}/user_delete/${id}`)); }
  // ── rental agreements ──
  agreements(filters: Record<string, unknown> = {}): Observable<{ items: Agreement[]; counts: Record<string, number> }> {
    return this.unwrap(this.http.get<Envelope<Agreement[]>>(`${this.base}/agreement_get/`, { params: this.params(filters) }))
      .pipe(map(e => ({ items: e.Result, counts: e.Counts ?? {} })));
  }
  agreement(id: number): Observable<Agreement> { return this.result(this.http.get<Envelope<Agreement[]>>(`${this.base}/agreement_get/${id}`)).pipe(map(r => r[0])); }
  createAgreement(form: FormData): Observable<Agreement> { return this.result(this.http.post<Envelope<Agreement>>(`${this.base}/agreement_create/`, form)); }
  resubmitAgreement(id: number, form: FormData): Observable<Agreement> { return this.result(this.http.put<Envelope<Agreement>>(`${this.base}/agreement_update/${id}`, form)); }
  cancelAgreement(id: number, reason = ''): Observable<Agreement> { return this.result(this.http.put<Envelope<Agreement>>(`${this.base}/agreement_update/${id}`, { status: 'Cancelled', reason })); }
  reviewAgreement(id: number, decision: 'approve' | 'reject', reason = ''): Observable<Agreement> {
    return this.result(this.http.put<Envelope<Agreement>>(`${this.base}/agreement_review/${id}`, { decision, reason }));
  }
  shareAgreement(id: number, email = false): Observable<AgreementShare> { return this.result(this.http.post<Envelope<AgreementShare>>(`${this.base}/agreement_link/${id}`, { email })); }
  agreementFile(id: number, which: 'original' | 'final'): Observable<Blob> {
    return this.http.get(`${this.base}/agreement_file/${id}`, { params: this.params({ which }), responseType: 'blob' });
  }
  publicAgreement(token: string, code: string): Observable<PublicAgreement> { return this.result(this.http.post<Envelope<PublicAgreement>>(`${this.base}/agreement_public/${token}/`, { code })); }
  publicAgreementFile(token: string, code: string): Observable<Blob> { return this.http.post(`${this.base}/agreement_public_file/${token}/`, { code }, { responseType: 'blob' }); }
  acceptAgreement(token: string, code: string, name: string): Observable<{ status: string; acceptedAt: string }> {
    return this.result(this.http.post<Envelope<{ status: string; acceptedAt: string }>>(`${this.base}/agreement_public_accept/${token}/`, { code, name }));
  }

  stats(): Observable<Record<string, any>> { return this.result(this.http.get<Envelope<Record<string, any>>>(`${this.base}/stats_get/`)); }
}
