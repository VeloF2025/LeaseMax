import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Image,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import {launchCamera, launchImageLibrary, ImagePickerResponse, MediaType} from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {PermissionsAndroid, Platform} from 'react-native';

import {gpsService, LocationCoords} from '../services/gps';
import {offlineService} from '../services/offline';
import {COLORS} from '../utils/constants';

const {width: screenWidth} = Dimensions.get('window');

interface PhotoCaptureProps {
  visible: boolean;
  onClose: () => void;
  onPhotosCaptured: (photos: CapturedPhoto[]) => void;
  workOrderId: string;
  maxPhotos?: number;
  requireLocation?: boolean;
}

interface CapturedPhoto {
  uri: string;
  caption?: string;
  location?: LocationCoords;
  timestamp: string;
}

interface PhotoItem extends CapturedPhoto {
  id: string;
}

// 🟢 WORKING: Photo capture component with geotagging and offline support
const PhotoCapture: React.FC<PhotoCaptureProps> = ({
  visible,
  onClose,
  onPhotosCaptured,
  workOrderId,
  maxPhotos = 10,
  requireLocation = true,
}) => {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [currentLocation, setCurrentLocation] = useState<LocationCoords | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState<boolean>(false);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // 🟢 WORKING: Get current location when modal opens
  useEffect(() => {
    if (visible && requireLocation) {
      getCurrentLocation();
    }
  }, [visible, requireLocation]);

  // 🟢 WORKING: Get current GPS location
  const getCurrentLocation = async (): Promise<void> => {
    setIsLoadingLocation(true);
    try {
      const location = await gpsService.getCurrentLocation();
      setCurrentLocation(location);
    } catch (error) {
      console.error('Error getting location for photos:', error);
      Alert.alert(
        'Location Error',
        'Could not get your current location. Photos will be saved without location data.',
        [
          {text: 'Continue', onPress: () => setCurrentLocation(null)},
          {text: 'Retry', onPress: getCurrentLocation},
        ]
      );
    } finally {
      setIsLoadingLocation(false);
    }
  };

  // 🟢 WORKING: Request camera permissions
  const requestCameraPermissions = async (): Promise<boolean> => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
        ]);

        return (
          granted[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED &&
          granted[PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE] === PermissionsAndroid.RESULTS.GRANTED
        );
      } catch (error) {
        console.error('Error requesting camera permissions:', error);
        return false;
      }
    }
    return true; // iOS permissions handled by Info.plist
  };

  // 🟢 WORKING: Launch camera to take photo
  const takePhoto = async (): Promise<void> => {
    if (photos.length >= maxPhotos) {
      Alert.alert('Photo Limit', `Maximum ${maxPhotos} photos allowed`);
      return;
    }

    const hasPermission = await requestCameraPermissions();
    if (!hasPermission) {
      Alert.alert('Permission Required', 'Camera permission is required to take photos');
      return;
    }

    const options = {
      mediaType: 'photo' as MediaType,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
    };

    launchCamera(options, (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        addPhoto(asset.uri!);
      }
    });
  };

  // 🟢 WORKING: Launch gallery to select photo
  const selectFromGallery = async (): Promise<void> => {
    if (photos.length >= maxPhotos) {
      Alert.alert('Photo Limit', `Maximum ${maxPhotos} photos allowed`);
      return;
    }

    const options = {
      mediaType: 'photo' as MediaType,
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
      selectionLimit: Math.min(3, maxPhotos - photos.length),
    };

    launchImageLibrary(options, (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }

      if (response.assets) {
        response.assets.forEach(asset => {
          if (asset.uri) {
            addPhoto(asset.uri);
          }
        });
      }
    });
  };

  // 🟢 WORKING: Add photo to collection
  const addPhoto = (uri: string): void => {
    const newPhoto: PhotoItem = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      uri,
      location: currentLocation || undefined,
      timestamp: new Date().toISOString(),
    };

    setPhotos(prev => [...prev, newPhoto]);
  };

  // 🟢 WORKING: Remove photo from collection
  const removePhoto = (photoId: string): void => {
    Alert.alert(
      'Remove Photo',
      'Are you sure you want to remove this photo?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setPhotos(prev => prev.filter(photo => photo.id !== photoId));
            if (selectedPhotoId === photoId) {
              setSelectedPhotoId(null);
            }
          },
        },
      ]
    );
  };

  // 🟢 WORKING: Update photo caption
  const updatePhotoCaption = (photoId: string, caption: string): void => {
    setPhotos(prev =>
      prev.map(photo =>
        photo.id === photoId ? {...photo, caption} : photo
      )
    );
  };

  // 🟢 WORKING: Save photos and close modal
  const savePhotos = async (): Promise<void> => {
    if (photos.length === 0) {
      Alert.alert('No Photos', 'Please capture at least one photo before saving');
      return;
    }

    setIsSaving(true);

    try {
      // Queue photos for offline sync
      for (const photo of photos) {
        await offlineService.queuePhotoUpload(
          workOrderId,
          photo.uri,
          'current_user', // TODO: Get actual user ID
          photo.caption,
          photo.location ? {
            latitude: photo.location.latitude,
            longitude: photo.location.longitude,
            timestamp: photo.timestamp,
            accuracy: photo.location.accuracy,
          } : undefined
        );
      }

      // Return captured photos
      const capturedPhotos: CapturedPhoto[] = photos.map(photo => ({
        uri: photo.uri,
        caption: photo.caption,
        location: photo.location,
        timestamp: photo.timestamp,
      }));

      onPhotosCaptured(capturedPhotos);
      
      // Reset state
      setPhotos([]);
      setSelectedPhotoId(null);
      
    } catch (error) {
      console.error('Error saving photos:', error);
      Alert.alert('Error', 'Failed to save photos. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // 🟢 WORKING: Show photo selection options
  const showPhotoOptions = (): void => {
    Alert.alert(
      'Add Photo',
      'Choose how you would like to add a photo',
      [
        {text: 'Take Photo', onPress: takePhoto},
        {text: 'Choose from Gallery', onPress: selectFromGallery},
        {text: 'Cancel', style: 'cancel'},
      ]
    );
  };

  // 🟢 WORKING: Render photo grid item
  const renderPhotoItem = (photo: PhotoItem, index: number) => (
    <TouchableOpacity
      key={photo.id}
      style={styles.photoItem}
      onPress={() => setSelectedPhotoId(photo.id)}
    >
      <Image source={{uri: photo.uri}} style={styles.photoImage} />
      <TouchableOpacity
        style={styles.removePhotoButton}
        onPress={() => removePhoto(photo.id)}
      >
        <Icon name="close" size={16} color={COLORS.white} />
      </TouchableOpacity>
      {photo.location && (
        <View style={styles.locationBadge}>
          <Icon name="location-on" size={12} color={COLORS.white} />
        </View>
      )}
      <Text style={styles.photoIndex}>{index + 1}</Text>
    </TouchableOpacity>
  );

  // 🟢 WORKING: Render selected photo with caption editor
  const renderPhotoEditor = () => {
    const selectedPhoto = photos.find(photo => photo.id === selectedPhotoId);
    if (!selectedPhoto) return null;

    return (
      <View style={styles.photoEditor}>
        <View style={styles.photoEditorHeader}>
          <Text style={styles.photoEditorTitle}>Edit Photo</Text>
          <TouchableOpacity
            onPress={() => setSelectedPhotoId(null)}
            style={styles.photoEditorClose}
          >
            <Icon name="close" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <Image source={{uri: selectedPhoto.uri}} style={styles.selectedPhoto} />

        <View style={styles.captionContainer}>
          <Text style={styles.captionLabel}>Caption (Optional)</Text>
          <TextInput
            style={styles.captionInput}
            placeholder="Add a description for this photo..."
            placeholderTextColor={COLORS.textSecondary}
            value={selectedPhoto.caption || ''}
            onChangeText={(text) => updatePhotoCaption(selectedPhoto.id, text)}
            multiline={true}
            numberOfLines={3}
          />
        </View>

        {selectedPhoto.location && (
          <View style={styles.locationInfo}>
            <Icon name="location-on" size={16} color={COLORS.success} />
            <Text style={styles.locationText}>
              Location: {selectedPhoto.location.latitude.toFixed(6)}, {selectedPhoto.location.longitude.toFixed(6)}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <Icon name="close" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>
            Photos ({photos.length}/{maxPhotos})
          </Text>
          <TouchableOpacity
            onPress={savePhotos}
            style={[styles.headerButton, styles.saveButton]}
            disabled={photos.length === 0 || isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.saveButtonText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        {isLoadingLocation && (
          <View style={styles.locationStatus}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.locationStatusText}>Getting location...</Text>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.content}>
          {selectedPhotoId ? (
            renderPhotoEditor()
          ) : (
            <>
              <View style={styles.photosGrid}>
                {photos.map((photo, index) => renderPhotoItem(photo, index))}
                {photos.length < maxPhotos && (
                  <TouchableOpacity
                    style={styles.addPhotoButton}
                    onPress={showPhotoOptions}
                  >
                    <Icon name="add-a-photo" size={32} color={COLORS.primary} />
                    <Text style={styles.addPhotoText}>Add Photo</Text>
                  </TouchableOpacity>
                )}
              </View>

              {photos.length === 0 && (
                <View style={styles.emptyState}>
                  <Icon name="photo-camera" size={60} color={COLORS.textSecondary} />
                  <Text style={styles.emptyStateTitle}>No Photos Yet</Text>
                  <Text style={styles.emptyStateText}>
                    Tap "Add Photo" to capture or select photos for this work order
                  </Text>
                </View>
              )}

              {photos.length > 0 && (
                <View style={styles.instructions}>
                  <Text style={styles.instructionText}>
                    Tap a photo to add a caption or tap "Add Photo" to capture more
                  </Text>
                </View>
              )}
            </>
          )}
        </ScrollView>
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
  headerButton: {
    padding: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 6,
    paddingHorizontal: 12,
  },
  saveButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  locationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: COLORS.info + '20',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  locationStatusText: {
    fontSize: 14,
    color: COLORS.info,
    marginLeft: 8,
  },
  content: {
    padding: 16,
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  photoItem: {
    width: (screenWidth - 48) / 3,
    aspectRatio: 1,
    marginBottom: 8,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: COLORS.error,
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: COLORS.success,
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoIndex: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: COLORS.textPrimary + '80',
    color: COLORS.white,
    fontSize: 12,
    fontWeight: 'bold',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    minWidth: 20,
    textAlign: 'center',
  },
  addPhotoButton: {
    width: (screenWidth - 48) / 3,
    aspectRatio: 1,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  addPhotoText: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 4,
    fontWeight: '600',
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
  instructions: {
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 8,
    marginTop: 16,
  },
  instructionText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  photoEditor: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
  },
  photoEditorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  photoEditorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  photoEditorClose: {
    padding: 4,
  },
  selectedPhoto: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 16,
  },
  captionContainer: {
    marginBottom: 16,
  },
  captionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  captionInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    textAlignVertical: 'top',
    minHeight: 80,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 8,
    borderRadius: 6,
  },
  locationText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
});

export default PhotoCapture;