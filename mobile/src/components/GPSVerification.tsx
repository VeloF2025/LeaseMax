import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MapView, {Marker, Circle, PROVIDER_GOOGLE} from 'react-native-maps';

import {gpsService, LocationCoords} from '../services/gps';
import {COLORS} from '../utils/constants';

interface GPSVerificationProps {
  visible: boolean;
  onClose: () => void;
  onLocationVerified: (location: LocationCoords) => void;
  targetAddress?: string;
  targetLocation?: {latitude: number; longitude: number};
  maxDistance?: number; // meters
  requireHighAccuracy?: boolean;
}

interface VerificationStatus {
  isVerifying: boolean;
  isVerified: boolean;
  error: string | null;
  currentLocation: LocationCoords | null;
  distance: number | null;
  accuracy: number | null;
}

// 🟢 WORKING: GPS verification component for location-based actions
const GPSVerification: React.FC<GPSVerificationProps> = ({
  visible,
  onClose,
  onLocationVerified,
  targetAddress,
  targetLocation,
  maxDistance = 100,
  requireHighAccuracy = true,
}) => {
  const [status, setStatus] = useState<VerificationStatus>({
    isVerifying: false,
    isVerified: false,
    error: null,
    currentLocation: null,
    distance: null,
    accuracy: null,
  });

  const [mapRegion, setMapRegion] = useState({
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  });

  // 🟢 WORKING: Start verification when modal opens
  useEffect(() => {
    if (visible) {
      startVerification();
    } else {
      resetVerification();
    }
  }, [visible]);

  // 🟢 WORKING: Reset verification status
  const resetVerification = (): void => {
    setStatus({
      isVerifying: false,
      isVerified: false,
      error: null,
      currentLocation: null,
      distance: null,
      accuracy: null,
    });
  };

  // 🟢 WORKING: Start GPS verification process
  const startVerification = async (): Promise<void> => {
    setStatus(prev => ({...prev, isVerifying: true, error: null}));

    try {
      // Initialize GPS service if needed
      const isInitialized = await gpsService.initialize();
      if (!isInitialized) {
        throw new Error('Could not initialize GPS service. Please check location permissions.');
      }

      // Get current location
      const currentLocation = await gpsService.getCurrentLocation(20000);
      
      // Update map region
      setMapRegion({
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      });

      let distance: number | null = null;
      let isLocationValid = true;

      // Calculate distance if target location is provided
      if (targetLocation) {
        distance = gpsService.calculateDistance(
          currentLocation.latitude,
          currentLocation.longitude,
          targetLocation.latitude,
          targetLocation.longitude
        );

        isLocationValid = distance <= maxDistance;
      }

      // Check accuracy requirements
      const accuracy = currentLocation.accuracy || 0;
      const isAccuracyValid = !requireHighAccuracy || accuracy <= 50;

      const isVerified = isLocationValid && isAccuracyValid;

      setStatus({
        isVerifying: false,
        isVerified,
        error: isVerified ? null : getVerificationError(distance, accuracy),
        currentLocation,
        distance,
        accuracy,
      });

    } catch (error: any) {
      console.error('GPS verification error:', error);
      setStatus({
        isVerifying: false,
        isVerified: false,
        error: error.message || 'Failed to get your location. Please try again.',
        currentLocation: null,
        distance: null,
        accuracy: null,
      });
    }
  };

  // 🟢 WORKING: Get verification error message
  const getVerificationError = (distance: number | null, accuracy: number): string => {
    if (distance !== null && distance > maxDistance) {
      return `You are ${Math.round(distance)}m away from the target location. You need to be within ${maxDistance}m.`;
    }
    
    if (requireHighAccuracy && accuracy > 50) {
      return `GPS accuracy is ${Math.round(accuracy)}m. Please move to an area with better GPS signal.`;
    }

    return 'Location verification failed. Please try again.';
  };

  // 🟢 WORKING: Handle confirmation of verified location
  const handleConfirmLocation = (): void => {
    if (status.isVerified && status.currentLocation) {
      onLocationVerified({
        latitude: status.currentLocation.latitude,
        longitude: status.currentLocation.longitude,
      });
    }
  };

  // 🟢 WORKING: Render verification status
  const renderVerificationStatus = () => {
    if (status.isVerifying) {
      return (
        <View style={styles.statusContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.statusText}>Getting your location...</Text>
          <Text style={styles.statusSubtext}>Please wait while we verify your GPS position</Text>
        </View>
      );
    }

    if (status.error) {
      return (
        <View style={styles.statusContainer}>
          <Icon name="error-outline" size={48} color={COLORS.error} />
          <Text style={styles.errorTitle}>Verification Failed</Text>
          <Text style={styles.errorText}>{status.error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={startVerification}
          >
            <Icon name="refresh" size={20} color={COLORS.white} />
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (status.isVerified) {
      return (
        <View style={styles.statusContainer}>
          <Icon name="check-circle" size={48} color={COLORS.success} />
          <Text style={styles.successTitle}>Location Verified</Text>
          <Text style={styles.successText}>Your location has been successfully verified</Text>
          
          <View style={styles.locationDetails}>
            {status.distance !== null && (
              <Text style={styles.detailText}>
                Distance: {Math.round(status.distance)}m
              </Text>
            )}
            {status.accuracy && (
              <Text style={styles.detailText}>
                Accuracy: ±{Math.round(status.accuracy)}m
              </Text>
            )}
          </View>

          <TouchableOpacity
            style={styles.confirmButton}
            onPress={handleConfirmLocation}
          >
            <Text style={styles.confirmButtonText}>Confirm Location</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return null;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>GPS Verification</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
          >
            <Icon name="close" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        {targetAddress && (
          <View style={styles.targetAddressContainer}>
            <Icon name="location-on" size={16} color={COLORS.textSecondary} />
            <Text style={styles.targetAddressText}>{targetAddress}</Text>
          </View>
        )}

        <View style={styles.mapContainer}>
          {status.currentLocation ? (
            <MapView
              provider={PROVIDER_GOOGLE}
              style={styles.map}
              region={mapRegion}
              showsUserLocation={true}
              showsMyLocationButton={false}
            >
              <Marker
                coordinate={{
                  latitude: status.currentLocation.latitude,
                  longitude: status.currentLocation.longitude,
                }}
                title="Your Location"
                description="Current position"
              />

              {targetLocation && (
                <>
                  <Marker
                    coordinate={targetLocation}
                    title="Target Location"
                    description={targetAddress || 'Target position'}
                    pinColor={COLORS.primary}
                  />
                  <Circle
                    center={targetLocation}
                    radius={maxDistance}
                    strokeColor={COLORS.primary}
                    fillColor={`${COLORS.primary}20`}
                    strokeWidth={2}
                  />
                </>
              )}
            </MapView>
          ) : (
            <View style={styles.mapPlaceholder}>
              <Icon name="location-off" size={40} color={COLORS.textSecondary} />
              <Text style={styles.mapPlaceholderText}>Map loading...</Text>
            </View>
          )}
        </View>

        <View style={styles.statusSection}>
          {renderVerificationStatus()}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: 4,
  },
  targetAddressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  targetAddressText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 4,
    flex: 1,
  },
  mapContainer: {
    height: 300,
    margin: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  mapPlaceholder: {
    flex: 1,
    backgroundColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapPlaceholderText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  statusSection: {
    flex: 1,
    justifyContent: 'center',
  },
  statusContainer: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  statusText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 16,
    textAlign: 'center',
  },
  statusSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.error,
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.success,
    marginTop: 16,
    textAlign: 'center',
  },
  successText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  locationDetails: {
    marginTop: 16,
    padding: 12,
    backgroundColor: COLORS.white,
    borderRadius: 8,
    minWidth: 200,
  },
  detailText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  confirmButton: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 8,
    marginTop: 20,
    minWidth: 200,
  },
  confirmButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default GPSVerification;