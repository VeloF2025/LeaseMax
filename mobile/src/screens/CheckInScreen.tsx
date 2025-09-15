import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {useSelector, useDispatch} from 'react-redux';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MapView, {Marker, PROVIDER_GOOGLE} from 'react-native-maps';

import {RootState} from '../store';
import {checkIn, checkOut, getCurrentLocation} from '../store/locationSlice';
import {COLORS} from '../utils/constants';
import GPSVerification from '../components/GPSVerification';

interface LocationCoords {
  latitude: number;
  longitude: number;
}

// 🟢 WORKING: Check-in/check-out screen with GPS verification
const CheckInScreen: React.FC = () => {
  const dispatch = useDispatch();
  const {user} = useSelector((state: RootState) => state.auth);
  const {currentLocation, isCheckedIn, checkInTime, loading, error} = useSelector(
    (state: RootState) => state.location
  );

  const [showGPSVerification, setShowGPSVerification] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<'checkin' | 'checkout' | null>(null);
  const [mapRegion, setMapRegion] = useState({
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });

  // 🟢 WORKING: Get current location on component mount
  useEffect(() => {
    dispatch(getCurrentLocation());
  }, [dispatch]);

  // 🟢 WORKING: Update map region when current location changes
  useEffect(() => {
    if (currentLocation) {
      setMapRegion({
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    }
  }, [currentLocation]);

  // 🟢 WORKING: Handle check-in action
  const handleCheckIn = (): void => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated');
      return;
    }

    setPendingAction('checkin');
    setShowGPSVerification(true);
  };

  // 🟢 WORKING: Handle check-out action
  const handleCheckOut = (): void => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated');
      return;
    }

    if (!isCheckedIn) {
      Alert.alert('Error', 'You are not currently checked in');
      return;
    }

    Alert.alert(
      'Confirm Check Out',
      'Are you sure you want to check out?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Check Out',
          onPress: () => {
            setPendingAction('checkout');
            setShowGPSVerification(true);
          },
        },
      ]
    );
  };

  // 🟢 WORKING: Handle GPS verification success
  const handleGPSVerified = async (location: LocationCoords): Promise<void> => {
    if (!user || !pendingAction) return;

    try {
      const actionData = {
        userId: user.id,
        location,
        timestamp: new Date().toISOString(),
      };

      if (pendingAction === 'checkin') {
        await dispatch(checkIn(actionData));
        Alert.alert('Success', 'Successfully checked in!');
      } else if (pendingAction === 'checkout') {
        await dispatch(checkOut(actionData));
        Alert.alert('Success', 'Successfully checked out!');
      }
    } catch (error) {
      console.error(`Error during ${pendingAction}:`, error);
      Alert.alert('Error', `Failed to ${pendingAction}. Please try again.`);
    } finally {
      setShowGPSVerification(false);
      setPendingAction(null);
    }
  };

  // 🟢 WORKING: Format time for display
  const formatTime = (timeString: string): string => {
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // 🟢 WORKING: Calculate worked hours
  const getWorkedHours = (): string => {
    if (!isCheckedIn || !checkInTime) return '0h 0m';

    const now = new Date();
    const checkInDate = new Date(checkInTime);
    const diffMs = now.getTime() - checkInDate.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    return `${diffHours}h ${diffMinutes}m`;
  };

  // 🟢 WORKING: Get status display information
  const getStatusInfo = () => {
    if (isCheckedIn) {
      return {
        status: 'Checked In',
        statusColor: COLORS.success,
        icon: 'check-circle',
        time: checkInTime ? formatTime(checkInTime) : 'Unknown',
        worked: getWorkedHours(),
      };
    } else {
      return {
        status: 'Checked Out',
        statusColor: COLORS.textSecondary,
        icon: 'radio-button-unchecked',
        time: 'Not checked in',
        worked: '0h 0m',
      };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Status Card */}
      <View style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <Icon name={statusInfo.icon} size={32} color={statusInfo.statusColor} />
          <View style={styles.statusInfo}>
            <Text style={[styles.statusText, {color: statusInfo.statusColor}]}>
              {statusInfo.status}
            </Text>
            <Text style={styles.timeText}>{statusInfo.time}</Text>
          </View>
        </View>
        
        <View style={styles.workedTimeContainer}>
          <Icon name="access-time" size={20} color={COLORS.textSecondary} />
          <Text style={styles.workedTimeText}>
            Time worked today: {statusInfo.worked}
          </Text>
        </View>
      </View>

      {/* Map Card */}
      <View style={styles.mapCard}>
        <Text style={styles.sectionTitle}>Current Location</Text>
        {currentLocation ? (
          <MapView
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            region={mapRegion}
            showsUserLocation={true}
            showsMyLocationButton={false}
            loadingEnabled={true}
          >
            <Marker
              coordinate={{
                latitude: currentLocation.latitude,
                longitude: currentLocation.longitude,
              }}
              title="Your Location"
              description="Current position"
            />
          </MapView>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Icon name="location-off" size={40} color={COLORS.textSecondary} />
            <Text style={styles.mapPlaceholderText}>
              Location not available
            </Text>
          </View>
        )}
        
        <TouchableOpacity
          style={styles.refreshLocationButton}
          onPress={() => dispatch(getCurrentLocation())}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Icon name="refresh" size={20} color={COLORS.primary} />
          )}
          <Text style={styles.refreshLocationText}>Refresh Location</Text>
        </TouchableOpacity>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsCard}>
        <Text style={styles.sectionTitle}>Actions</Text>
        
        {!isCheckedIn ? (
          <TouchableOpacity
            style={[styles.actionButton, styles.checkInButton]}
            onPress={handleCheckIn}
            disabled={loading || !currentLocation}
          >
            {loading && pendingAction === 'checkin' ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Icon name="play-circle-outline" size={24} color={COLORS.white} />
                <Text style={styles.actionButtonText}>Check In</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.actionButton, styles.checkOutButton]}
            onPress={handleCheckOut}
            disabled={loading}
          >
            {loading && pendingAction === 'checkout' ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Icon name="stop-circle" size={24} color={COLORS.white} />
                <Text style={styles.actionButtonText}>Check Out</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {!currentLocation && (
          <View style={styles.warningContainer}>
            <Icon name="warning" size={16} color={COLORS.warning} />
            <Text style={styles.warningText}>
              Location access required for check-in/check-out
            </Text>
          </View>
        )}
      </View>

      {/* GPS Verification Modal */}
      {showGPSVerification && (
        <GPSVerification
          visible={showGPSVerification}
          onClose={() => {
            setShowGPSVerification(false);
            setPendingAction(null);
          }}
          onLocationVerified={handleGPSVerified}
        />
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  statusCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusInfo: {
    marginLeft: 12,
    flex: 1,
  },
  statusText: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  timeText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  workedTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 8,
  },
  workedTimeText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    marginLeft: 8,
    fontWeight: '600',
  },
  mapCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  map: {
    height: 200,
    borderRadius: 8,
    marginBottom: 12,
  },
  mapPlaceholder: {
    height: 200,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  mapPlaceholderText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  refreshLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
  },
  refreshLocationText: {
    fontSize: 14,
    color: COLORS.primary,
    marginLeft: 4,
    fontWeight: '600',
  },
  actionsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 8,
    minHeight: 56,
  },
  checkInButton: {
    backgroundColor: COLORS.success,
  },
  checkOutButton: {
    backgroundColor: COLORS.error,
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warningLight,
    padding: 12,
    borderRadius: 6,
    marginTop: 12,
  },
  warningText: {
    fontSize: 14,
    color: COLORS.warning,
    marginLeft: 8,
    flex: 1,
  },
});

export default CheckInScreen;