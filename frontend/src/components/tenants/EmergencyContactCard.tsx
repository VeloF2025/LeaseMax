// 🟢 WORKING: Emergency contact card component for displaying tenant emergency contact information
import React from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Avatar,
  IconButton,
  Tooltip,
  Chip,
  Stack,
  Divider
} from '@mui/material';
import {
  Phone,
  Email,
  Edit,
  Delete,
  ContactPhone,
  PersonPin,
  Home
} from '@mui/icons-material';
import { EmergencyContact } from '../../types/tenant';

export interface EmergencyContactCardProps {
  contact: EmergencyContact;
  onEdit?: (contact: EmergencyContact) => void;
  onDelete?: (contact: EmergencyContact) => void;
  onCall?: (phone: string) => void;
  onEmail?: (email: string) => void;
  readOnly?: boolean;
}

const EmergencyContactCard: React.FC<EmergencyContactCardProps> = ({
  contact,
  onEdit,
  onDelete,
  onCall,
  onEmail,
  readOnly = false
}) => {
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatPhone = (phone: string) => {
    // Basic phone formatting for US numbers
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }
    return phone;
  };

  const getRelationshipColor = (relationship: string) => {
    const rel = relationship.toLowerCase();
    if (rel.includes('parent') || rel.includes('mother') || rel.includes('father')) {
      return 'primary';
    } else if (rel.includes('spouse') || rel.includes('partner')) {
      return 'secondary';
    } else if (rel.includes('sibling') || rel.includes('brother') || rel.includes('sister')) {
      return 'info';
    } else if (rel.includes('friend')) {
      return 'success';
    } else if (rel.includes('work') || rel.includes('colleague')) {
      return 'warning';
    }
    return 'default';
  };

  return (
    <Card 
      variant="outlined"
      sx={{
        height: '100%',
        transition: 'all 0.2s ease-in-out',
        '&:hover': {
          boxShadow: 2
        }
      }}
    >
      <CardContent sx={{ p: 2 }}>
        {/* Header with avatar and primary indicator */}
        <Box display="flex" alignItems="flex-start" mb={2}>
          <Avatar
            sx={{
              bgcolor: 'primary.main',
              width: 48,
              height: 48,
              mr: 2,
              fontSize: '1.1rem'
            }}
          >
            {getInitials(contact.name)}
          </Avatar>
          
          <Box flexGrow={1} minWidth={0}>
            <Box display="flex" alignItems="center" justifyContent="space-between">
              <Typography variant="h6" component="div" noWrap>
                {contact.name}
              </Typography>
              {contact.isPrimary && (
                <Chip
                  label="Primary"
                  size="small"
                  color="primary"
                  variant="filled"
                />
              )}
            </Box>
            
            <Chip
              label={contact.relationship}
              size="small"
              color={getRelationshipColor(contact.relationship) as any}
              variant="outlined"
              sx={{ mt: 0.5 }}
            />
          </Box>
        </Box>

        <Stack spacing={1.5}>
          {/* Phone Number */}
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Box display="flex" alignItems="center" minWidth={0} flexGrow={1}>
              <Phone sx={{ fontSize: 18, mr: 1, color: 'text.secondary' }} />
              <Typography variant="body2" noWrap>
                {formatPhone(contact.phone)}
              </Typography>
            </Box>
            {onCall && (
              <Tooltip title="Call">
                <IconButton 
                  size="small" 
                  onClick={() => onCall(contact.phone)}
                  sx={{ ml: 1 }}
                >
                  <Phone fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>

          {/* Email */}
          {contact.email && (
            <Box display="flex" alignItems="center" justifyContent="space-between">
              <Box display="flex" alignItems="center" minWidth={0} flexGrow={1}>
                <Email sx={{ fontSize: 18, mr: 1, color: 'text.secondary' }} />
                <Typography variant="body2" noWrap>
                  {contact.email}
                </Typography>
              </Box>
              {onEmail && (
                <Tooltip title="Email">
                  <IconButton 
                    size="small" 
                    onClick={() => onEmail(contact.email)}
                    sx={{ ml: 1 }}
                  >
                    <Email fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          )}

          {/* Address */}
          {contact.address && (
            <>
              <Divider sx={{ my: 1 }} />
              <Box display="flex" alignItems="flex-start">
                <Home sx={{ fontSize: 18, mr: 1, mt: 0.25, color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary">
                  {contact.address}
                </Typography>
              </Box>
            </>
          )}
        </Stack>

        {/* Action Buttons */}
        {!readOnly && (onEdit || onDelete) && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box display="flex" justifyContent="flex-end" gap={1}>
              {onEdit && (
                <Tooltip title="Edit Contact">
                  <IconButton 
                    size="small" 
                    onClick={() => onEdit(contact)}
                    color="primary"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {onDelete && (
                <Tooltip title="Delete Contact">
                  <IconButton 
                    size="small" 
                    onClick={() => onDelete(contact)}
                    color="error"
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default EmergencyContactCard;