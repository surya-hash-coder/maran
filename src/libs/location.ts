// libs/location.ts

interface Location {
  latitude: number;
  longitude: number;
  accuracy?: number; // GPS accuracy in meters
}

interface OfficeLocation {
  id?: number;
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
}

interface GeofenceResult {
  isWithin: boolean;
  distance: number;
  officeLocation?: OfficeLocation;
  message: string;
  needsBetterAccuracy?: boolean;
}

/**
 * Calculate distance using Haversine formula
 */
export const calculateDistance = (point1: Location, point2: Location): number => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (point1.latitude * Math.PI) / 180;
  const φ2 = (point2.latitude * Math.PI) / 180;
  const Δφ = ((point2.latitude - point1.latitude) * Math.PI) / 180;
  const Δλ = ((point2.longitude - point1.longitude) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

/**
 * Check if location accuracy is acceptable
 */
export const isAccuracyAcceptable = (accuracy: number = 0, maxAccuracy: number = 100): boolean => {
  return accuracy <= maxAccuracy;
};

/**
 * Get the nearest office location
 */
export const getNearestOffice = (
  userLocation: Location,
  officeLocations: OfficeLocation[]
): { office: OfficeLocation; distance: number } | null => {
  if (officeLocations.length === 0) return null;

  let nearest = null;
  let minDistance = Infinity;

  for (const office of officeLocations) {
    const distance = calculateDistance(userLocation, {
      latitude: office.latitude,
      longitude: office.longitude
    });
    
    if (distance < minDistance) {
      minDistance = distance;
      nearest = office;
    }
  }

  return nearest ? { office: nearest, distance: minDistance } : null;
};

/**
 * Enhanced geofence check with detailed results
 */
export const checkGeofence = (
  userLocation: Location,
  officeLocations: OfficeLocation[],
  options: {
    requireAccuracy?: boolean;
    maxAccuracy?: number;
    bufferRadius?: number; // Additional buffer for edge cases
  } = {}
): GeofenceResult => {
  const {
    requireAccuracy = true,
    maxAccuracy = 100, // 100 meters accuracy threshold
    bufferRadius = 0 // Optional buffer zone
  } = options;

  // Check accuracy if required and accuracy data is available
  if (requireAccuracy && userLocation.accuracy) {
    if (!isAccuracyAcceptable(userLocation.accuracy, maxAccuracy)) {
      return {
        isWithin: false,
        distance: 0,
        message: `Location accuracy is ${Math.round(userLocation.accuracy)}m, which is too low. Please enable high accuracy GPS or move to a better location.`,
        needsBetterAccuracy: true
      };
    }
  }

  if (officeLocations.length === 0) {
    return {
      isWithin: false,
      distance: 0,
      message: 'No office locations configured'
    };
  }

  // Check each office location
  for (const office of officeLocations) {
    const distance = calculateDistance(userLocation, {
      latitude: office.latitude,
      longitude: office.longitude
    });
    
    const effectiveRadius = office.radius + bufferRadius;
    
    if (distance <= effectiveRadius) {
      const remainingDistance = Math.max(0, office.radius - distance);
      return {
        isWithin: true,
        distance,
        officeLocation: office,
        message: `Within ${office.name}. ${Math.round(remainingDistance)}m inside geofence.`
      };
    }
  }

  // If not within any office, find the nearest one
  const nearest = getNearestOffice(userLocation, officeLocations);
  
  if (nearest) {
    const distance = nearest.distance;
    const nearestOffice = nearest.office;
    const distanceOutside = distance - nearestOffice.radius;
    
    return {
      isWithin: false,
      distance,
      officeLocation: nearestOffice,
      message: `You are ${Math.round(distance)}m from ${nearestOffice.name} (${Math.round(distanceOutside)}m outside the ${nearestOffice.radius}m geofence).`
    };
  }

  return {
    isWithin: false,
    distance: 0,
    message: 'Could not determine location relative to office'
  };
};

/**
 * Get human readable distance
 */
export const getReadableDistance = (meters: number): string => {
  if (meters < 1000) {
    return `${Math.round(meters)} meters`;
  } else {
    return `${(meters / 1000).toFixed(2)} km`;
  }
};
