import { Injectable } from '@angular/core';

/** Asks the browser for the visitor's position (used by the Nearby button). */
@Injectable({ providedIn: 'root' })
export class LocationService {
  locate(): Promise<{ lat: string; lng: string }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error('Your browser can’t share your location.')); return; }
      navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) }),
        e => reject(new Error(e.code === 1 ? 'Location is blocked — allow it in your browser to see homes near you.' : 'We couldn’t find your location. Please try again.')),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    });
  }
}
