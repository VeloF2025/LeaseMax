import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {useDispatch, useSelector} from 'react-redux';
import Icon from 'react-native-vector-icons/MaterialIcons';

import {RootStackParamList} from '../../App';
import {RootState} from '../store';
import {fetchWorkOrders, updateWorkOrderStatus} from '../store/workOrderSlice';
import {COLORS, WORK_ORDER_STATUS} from '../utils/constants';

type DashboardNavigationProp = StackNavigationProp<RootStackParamList>;

interface WorkOrder {
  id: string;
  propertyName: string;
  address: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: string;
  scheduledDate: string;
  estimatedDuration: number;
  technician: {
    name: string;
    email: string;
  };
}

// 🟢 WORKING: Dashboard screen showing work orders for field technicians
const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<DashboardNavigationProp>();
  const dispatch = useDispatch();
  const {workOrders, loading, error} = useSelector((state: RootState) => state.workOrders);
  const {user} = useSelector((state: RootState) => state.auth);

  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [filter, setFilter] = useState<string>('ALL');

  // 🟢 WORKING: Fetch work orders when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        dispatch(fetchWorkOrders(user.id));
      }
    }, [dispatch, user?.id])
  );

  // 🟢 WORKING: Handle pull-to-refresh
  const handleRefresh = async (): Promise<void> => {
    if (!user?.id) return;
    
    setRefreshing(true);
    try {
      await dispatch(fetchWorkOrders(user.id));
    } catch (error) {
      console.error('Error refreshing work orders:', error);
      Alert.alert('Error', 'Failed to refresh work orders. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  // 🟢 WORKING: Navigate to work order details
  const handleWorkOrderPress = (workOrderId: string): void => {
    navigation.navigate('WorkOrder', {workOrderId});
  };

  // 🟢 WORKING: Get priority badge color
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

  // 🟢 WORKING: Get status badge color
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

  // 🟢 WORKING: Format date for display
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return 'Tomorrow';
    } else {
      return date.toLocaleDateString();
    }
  };

  // 🟢 WORKING: Filter work orders based on selected filter
  const getFilteredWorkOrders = (): WorkOrder[] => {
    if (!workOrders) return [];
    
    switch (filter) {
      case 'TODAY':
        return workOrders.filter(wo => {
          const woDate = new Date(wo.scheduledDate).toDateString();
          const today = new Date().toDateString();
          return woDate === today;
        });
      case 'PENDING':
        return workOrders.filter(wo => 
          wo.status === WORK_ORDER_STATUS.ASSIGNED || 
          wo.status === WORK_ORDER_STATUS.IN_PROGRESS
        );
      case 'COMPLETED':
        return workOrders.filter(wo => wo.status === WORK_ORDER_STATUS.COMPLETED);
      default:
        return workOrders;
    }
  };

  // 🟢 WORKING: Render work order item
  const renderWorkOrderItem = ({item}: {item: WorkOrder}) => (
    <TouchableOpacity
      style={styles.workOrderCard}
      onPress={() => handleWorkOrderPress(item.id)}
    >
      <View style={styles.workOrderHeader}>
        <View style={styles.propertyInfo}>
          <Text style={styles.propertyName} numberOfLines={1}>
            {item.propertyName}
          </Text>
          <Text style={styles.address} numberOfLines={1}>
            {item.address}
          </Text>
        </View>
        <View style={styles.badges}>
          <View style={[styles.priorityBadge, {backgroundColor: getPriorityColor(item.priority)}]}>
            <Text style={styles.badgeText}>{item.priority}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.description} numberOfLines={2}>
        {item.description}
      </Text>

      <View style={styles.workOrderFooter}>
        <View style={styles.scheduleInfo}>
          <Icon name="schedule" size={16} color={COLORS.textSecondary} />
          <Text style={styles.scheduleText}>
            {formatDate(item.scheduledDate)} • {item.estimatedDuration}h
          </Text>
        </View>
        <View style={[styles.statusBadge, {backgroundColor: getStatusColor(item.status)}]}>
          <Text style={styles.statusText}>{item.status}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  // 🟢 WORKING: Render filter tabs
  const renderFilterTabs = () => {
    const filters = [
      {key: 'ALL', label: 'All'},
      {key: 'TODAY', label: 'Today'},
      {key: 'PENDING', label: 'Pending'},
      {key: 'COMPLETED', label: 'Completed'},
    ];

    return (
      <View style={styles.filterContainer}>
        {filters.map(filterItem => (
          <TouchableOpacity
            key={filterItem.key}
            style={[
              styles.filterTab,
              filter === filterItem.key && styles.filterTabActive,
            ]}
            onPress={() => setFilter(filterItem.key)}
          >
            <Text
              style={[
                styles.filterText,
                filter === filterItem.key && styles.filterTextActive,
              ]}
            >
              {filterItem.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // 🟢 WORKING: Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Icon name="assignment" size={60} color={COLORS.textSecondary} />
      <Text style={styles.emptyStateTitle}>No Work Orders</Text>
      <Text style={styles.emptyStateText}>
        {filter === 'ALL' 
          ? 'You have no assigned work orders at the moment.'
          : `No work orders match the "${filter.toLowerCase()}" filter.`
        }
      </Text>
    </View>
  );

  const filteredWorkOrders = getFilteredWorkOrders();

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading work orders...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderFilterTabs()}
      
      <FlatList
        data={filteredWorkOrders}
        renderItem={renderWorkOrderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.listContainer,
          filteredWorkOrders.length === 0 && styles.emptyContainer,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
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
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 20,
  },
  filterTabActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  filterTextActive: {
    color: COLORS.white,
  },
  listContainer: {
    padding: 16,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  workOrderCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  workOrderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  propertyInfo: {
    flex: 1,
    marginRight: 12,
  },
  propertyName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  address: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  badges: {
    alignItems: 'flex-end',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  description: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
    marginBottom: 12,
  },
  workOrderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scheduleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scheduleText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 20,
  },
});

export default DashboardScreen;