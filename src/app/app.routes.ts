import { Routes } from '@angular/router';
import { adminGuard, agentGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  {
    path: '', loadComponent: () => import('./shared/shell/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', title: 'EstateCraft — Verified Rental Homes in Visakhapatnam', loadComponent: () => import('./pages/home/home').then(m => m.Home) },
      { path: 'homes', title: 'Search homes — EstateCraft', loadComponent: () => import('./pages/search/search').then(m => m.Search) },
      { path: 'homes/:id', title: 'Home details — EstateCraft', loadComponent: () => import('./pages/details/details').then(m => m.Details) },
      { path: 'saved', title: 'Saved homes — EstateCraft', loadComponent: () => import('./pages/saved/saved').then(m => m.Saved) },
    ]
  },
  { path: 'login', title: 'Log in — EstateCraft', loadComponent: () => import('./pages/auth/auth').then(m => m.Auth), data: { mode: 'login' } },
  { path: 'agreement/:token', title: 'Your rental agreement — EstateCraft', loadComponent: () => import('./pages/agreement/agreement').then(m => m.AgreementPage) },
  { path: 'signup', title: 'Admin sign-up — EstateCraft', canActivate: [guestGuard], loadComponent: () => import('./pages/auth/auth').then(m => m.Auth), data: { mode: 'signup' } },
  {
    path: 'admin', title: 'Admin — EstateCraft', canActivate: [adminGuard],
    loadComponent: () => import('./admin/admin-shell/admin-shell').then(m => m.AdminShell),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./admin/overview/overview').then(m => m.Overview) },
      { path: 'properties', loadComponent: () => import('./admin/properties/properties').then(m => m.AdminProperties) },
      { path: 'approvals', title: 'Approvals — EstateCraft', loadComponent: () => import('./admin/approvals/approvals').then(m => m.AdminApprovals) },
      { path: 'agreements', title: 'Agreements — EstateCraft', data: { role: 'admin' }, loadComponent: () => import('./shared/agreements/agreements').then(m => m.Agreements) },
      { path: 'agents', title: 'Agents — EstateCraft', loadComponent: () => import('./admin/agents/agents').then(m => m.AdminAgents) },
      { path: 'notifications', title: 'Notifications — EstateCraft', loadComponent: () => import('./shared/notifications/notifications').then(m => m.Notifications) },
      { path: 'enquiries', loadComponent: () => import('./admin/enquiries/enquiries').then(m => m.AdminEnquiries) },
      { path: 'locations', loadComponent: () => import('./admin/locations/locations').then(m => m.AdminLocations) },
    ]
  },
  {
    path: 'agent', title: 'Agent — EstateCraft', canActivate: [agentGuard],
    loadComponent: () => import('./agent/agent-shell/agent-shell').then(m => m.AgentShell),
    children: [
      { path: '', pathMatch: 'full', title: 'Dashboard — EstateCraft', loadComponent: () => import('./agent/dashboard/dashboard').then(m => m.AgentDashboard) },
      { path: 'properties', title: 'My properties — EstateCraft', loadComponent: () => import('./agent/properties/properties').then(m => m.AgentProperties) },
      { path: 'properties/:id', title: 'Property — EstateCraft', loadComponent: () => import('./agent/property-detail/property-detail').then(m => m.AgentPropertyDetail) },
      { path: 'enquiries', title: 'Enquiries — EstateCraft', loadComponent: () => import('./agent/enquiries/enquiries').then(m => m.AgentEnquiries) },
      { path: 'enquiries/:id', title: 'Enquiry — EstateCraft', loadComponent: () => import('./agent/enquiry-detail/enquiry-detail').then(m => m.AgentEnquiryDetail) },
      { path: 'visits', title: 'Visits — EstateCraft', loadComponent: () => import('./agent/visits/visits').then(m => m.AgentVisits) },
      { path: 'agreements', title: 'Agreements — EstateCraft', data: { role: 'agent' }, loadComponent: () => import('./shared/agreements/agreements').then(m => m.Agreements) },
      { path: 'bookings', title: 'Bookings — EstateCraft', loadComponent: () => import('./agent/bookings/bookings').then(m => m.AgentBookings) },
      { path: 'notifications', title: 'Notifications — EstateCraft', loadComponent: () => import('./shared/notifications/notifications').then(m => m.Notifications) },
    ]
  },
  { path: '**', title: 'Not found — EstateCraft', loadComponent: () => import('./pages/not-found/not-found').then(m => m.NotFound) }
];
