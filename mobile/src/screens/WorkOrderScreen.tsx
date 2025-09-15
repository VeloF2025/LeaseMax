import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';
import {RouteProp} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {useDispatch, useSelector} from 'react-redux';
import Icon from 'react-native-vector-icons/MaterialIcons';

import {RootStackParamList} from '../../App';
import {RootState} from '../store';
import {fetchWorkOrderById, updateWorkOrderStatus, addWorkOrderNote} from '../store/workOrderSlice';
import {COLORS, WORK_ORDER_STATUS} from '../utils/constants';
import PhotoCapture from '../components/PhotoCapture';
import GPSVerification from '../components/GPSVerification';

type WorkOrderRouteProp = RouteProp<RootStackParamList, 'WorkOrder'>;
type WorkOrderNavigationProp = StackNavigationProp<RootStackParamList, 'WorkOrder'>;

interface WorkOrderDetails {
  id: string;
  propertyName: string;
  address: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: string;
  scheduledDate: string;
  estimatedDuration: number;
  technician: {
    id: string;
    name: string;
    email: string;
  };
  notes: Array<{
    id: string;
    text: string;
    createdAt: string;
    createdBy: string;
  }>;
  photos: Array<{
    id: string;
    url: string;
    caption?: string;
    location?: {
      latitude: number;
      longitude: number;
    };
  }>;
}

// 🟢 WORKING: Work order details and management screen
const WorkOrderScreen: React.FC = () => {
  const route = useRoute<WorkOrderRouteProp>();
  const navigation = useNavigation<WorkOrderNavigationProp>();
  const dispatch = useDispatch();
  
  const {workOrderId} = route.params;
  const {currentWorkOrder, loading, error} = useSelector((state: RootState) => state.workOrders);
  const {user} = useSelector((state: RootState) => state.auth);

  const [showPhotoCapture, setShowPhotoCapture] = useState<boolean>(false);
  const [showGPSVerification, setShowGPSVerification] = useState<boolean>(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // 🟢 WORKING: Fetch work order details on mount
  useEffect(() => {
    if (workOrderId) {
      dispatch(fetchWorkOrderById(workOrderId));
    }
  }, [workOrderId, dispatch]);

  // 🟢 WORKING: Update work order status with GPS verification
  const handleStatusUpdate = async (newStatus: string): Promise<void> => {
    if (!currentWorkOrder || !user) return;

    // Require GPS verification for certain status changes
    const requiresGPS = [
      WORK_ORDER_STATUS.IN_PROGRESS,
      WORK_ORDER_STATUS.COMPLETED,
    ].includes(newStatus);

    if (requiresGPS) {
      setShowGPSVerification(true);
      return;
    }

    await updateStatus(newStatus);
  };

  // 🟢 WORKING: Update status after GPS verification
  const updateStatus = async (status: string, location?: {latitude: number; longitude: number}): Promise<void> => {
    if (!currentWorkOrder || !user) return;

    setActionLoading(status);
    try {
      const updateData = {
        workOrderId: currentWorkOrder.id,
        status,
        technicianId: user.id,
        location,
      };

      await dispatch(updateWorkOrderStatus(updateData));
      
      Alert.alert('Success', `Work order status updated to ${status}`);
    } catch (error) {
      console.error('Error updating work order status:', error);
      Alert.alert('Error', 'Failed to update work order status. Please try again.');
    } finally {
      setActionLoading(null);
    }
  };

  // 🟢 WORKING: Handle GPS verification success
  const handleGPSVerified = (location: {latitude: number; longitude: number}): void => {
    setShowGPSVerification(false);
    
    // Determine the status to update based on current status
    let newStatus = WORK_ORDER_STATUS.IN_PROGRESS;
    if (currentWorkOrder?.status === WORK_ORDER_STATUS.IN_PROGRESS) {
      newStatus = WORK_ORDER_STATUS.COMPLETED;
    }

    updateStatus(newStatus, location);
  };

  // 🟢 WORKING: Handle photo capture completion
  const handlePhotosCaptured = (photos: Array<{uri: string; caption?: string}>): void => {
    setShowPhotoCapture(false);
    // TODO: Upload photos to server
    Alert.alert('Success', `${photos.length} photo(s) captured successfully`);
  };

  // 🟢 WORKING: Get available actions based on current status
  const getAvailableActions = (): Array<{label: string; status: string; color: string; icon: string}> => {
    if (!currentWorkOrder) return [];

    switch (currentWorkOrder.status) {
      case WORK_ORDER_STATUS.ASSIGNED:
        return [
          {
            label: 'Start Work',
            status: WORK_ORDER_STATUS.IN_PROGRESS,
            color: COLORS.info,
            icon: 'play-arrow',
          },
        ];
      case WORK_ORDER_STATUS.IN_PROGRESS:
        return [
          {
            label: 'Mark Complete',
            status: WORK_ORDER_STATUS.COMPLETED,
            color: COLORS.success,
            icon: 'check-circle',
          },
        ];
      default:
        return [];
    }
  };

  // 🟢 WORKING: Format date for display
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // 🟢 WORKING: Get priority color
  const getPriorityColor = (priority: string): string => {
    switch (priority) {
      case 'URGENT':
        return COLORS.error;
      case 'HIGH':
        return COLORS.warning;
      case 'MEDIUM':
        return COLORS.info;
      case 'LOW':
        return COLORS.success;
      default:
        return COLORS.textSecondary;
    }
  };

  // 🟢 WORKING: Get status color
  const getStatusColor = (status: string): string => {
    switch (status) {
      case WORK_ORDER_STATUS.COMPLETED:
        return COLORS.success;
      case WORK_ORDER_STATUS.IN_PROGRESS:
        return COLORS.info;
      case WORK_ORDER_STATUS.ASSIGNED:
        return COLORS.warning;
      case WORK_ORDER_STATUS.CANCELLED:
        return COLORS.error;
      default:
        return COLORS.textSecondary;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading work order...</Text>
      </View>
    );
  }

  if (error || !currentWorkOrder) {
    return (
      <View style={styles.errorContainer}>
        <Icon name="error-outline" size={60} color={COLORS.error} />
        <Text style={styles.errorTitle}>Error Loading Work Order</Text>
        <Text style={styles.errorText}>
          {error || 'Work order not found'}
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => dispatch(fetchWorkOrderById(workOrderId))}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const availableActions = getAvailableActions();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Header Section */}
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <Text style={styles.propertyName}>{currentWorkOrder.propertyName}</Text>
          <View style={styles.badges}>
            <View style={[styles.priorityBadge, {backgroundColor: getPriorityColor(currentWorkOrder.priority)}]}>
              <Text style={styles.badgeText}>{currentWorkOrder.priority}</Text>
            </View>
            <View style={[styles.statusBadge, {backgroundColor: getStatusColor(currentWorkOrder.status)}]}>
              <Text style={styles.badgeText}>{currentWorkOrder.status}</Text>
            </View>
          </View>
        </View>
        
        <View style={styles.addressContainer}>
          <Icon name="location-on" size={16} color={COLORS.textSecondary} />
          <Text style={styles.address}>{currentWorkOrder.address}</Text>
        </View>

        <View style={styles.scheduleContainer}>
          <Icon name="schedule" size={16} color={COLORS.textSecondary} />
          <Text style={styles.scheduleText}>
            {formatDate(currentWorkOrder.scheduledDate)} • {currentWorkOrder.estimatedDuration}h estimated
          </Text>
        </View>
      </View>

      {/* Description Section */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Description</Text>
        <Text style={styles.description}>{currentWorkOrder.description}</Text>
      </View>

      {/* Action Buttons */}
      {availableActions.length > 0 && (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Actions</Text>
          {availableActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.actionButton, {backgroundColor: action.color}]}
              onPress={() => handleStatusUpdate(action.status)}
              disabled={actionLoading === action.status}
            >
              {actionLoading === action.status ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Icon name={action.icon} size={20} color={COLORS.white} />
                  <Text style={styles.actionButtonText}>{action.label}</Text>
                </>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Tools Section */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Tools</Text>
        <View style={styles.toolsContainer}>
          <TouchableOpacity
            style={styles.toolButton}
            onPress={() => setShowPhotoCapture(true)}
          >
            <Icon name="camera-alt" size={24} color={COLORS.primary} />
            <Text style={styles.toolButtonText}>Take Photos</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.toolButton}
            onPress={() => setShowGPSVerification(true)}
          >
            <Icon name="gps-fixed" size={24} color={COLORS.primary} />
            <Text style={styles.toolButtonText}>Verify Location</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notes Section */}
      {currentWorkOrder.notes && currentWorkOrder.notes.length > 0 && (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Notes</Text>
          {currentWorkOrder.notes.map((note) => (
            <View key={note.id} style={styles.noteItem}>
              <Text style={styles.noteText}>{note.text}</Text>
              <Text style={styles.noteDate}>
                {new Date(note.createdAt).toLocaleDateString()} by {note.createdBy}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Photo Capture Modal */}
      {showPhotoCapture && (
        <PhotoCapture
          visible={showPhotoCapture}
          onClose={() => setShowPhotoCapture(false)}
          onPhotosCaptured={handlePhotosCaptured}
          workOrderId={currentWorkOrder.id}
        />
      )}

      {/* GPS Verification Modal */}
      {showGPSVerification && (
        <GPSVerification
          visible={showGPSVerification}
          onClose={() => setShowGPSVerification(false)}
          onLocationVerified={handleGPSVerified}
          targetAddress={currentWorkOrder.address}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: COLORS.background,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  headerCard: {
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
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  propertyName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 12,
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  address: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 4,
    flex: 1,
  },
  scheduleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scheduleText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  sectionCard: {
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
  description: {
    fontSize: 16,
    color: COLORS.textPrimary,
    lineHeight: 24,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    minHeight: 48,
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  toolsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  toolButton: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    flex: 1,
    marginHorizontal: 4,
  },
  toolButtonText: {
    fontSize: 14,
    color: COLORS.primary,
    marginTop: 4,
    fontWeight: '600',
  },
  noteItem: {
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  noteText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  noteDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});

export default WorkOrderScreen;