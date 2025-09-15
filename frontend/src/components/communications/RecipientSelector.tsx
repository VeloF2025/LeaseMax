// 🟢 WORKING: RecipientSelector component for selecting message recipients
import React, { useState, useEffect } from 'react';
import {
  Box,
  Chip,
  Autocomplete,
  TextField,
  Typography,
  Avatar,
  IconButton,
  Paper,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Checkbox,
  Button,
  Collapse,
  Alert,
} from '@mui/material';
import {
  Person as PersonIcon,
  Group as GroupIcon,
  Business as BusinessIcon,
  Home as HomeIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Clear as ClearIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { ConversationParticipant } from '../../types/communications';

interface User {
  id: string;
  name: string;
  email: string;
  type: 'tenant' | 'manager' | 'vendor' | 'admin';
  avatar?: string;
  propertyId?: string;
  propertyName?: string;
  unitId?: string;
  unitNumber?: string;
  isActive: boolean;
}

interface Property {
  id: string;
  name: string;
  address: string;
  unitCount: number;
  tenantCount: number;
}

interface Unit {
  id: string;
  unitNumber: string;
  propertyId: string;
  propertyName: string;
  tenant?: {
    id: string;
    name: string;
    email: string;
  };
}

interface Group {
  id: string;
  name: string;
  description?: string;
  memberCount: number;
  type: 'property' | 'unit_type' | 'custom';
}

interface RecipientSelectorProps {
  selectedRecipients: ConversationParticipant[];
  onRecipientsChange: (recipients: ConversationParticipant[]) => void;
  maxRecipients?: number;
  allowGroups?: boolean;
  allowProperties?: boolean;
  filterUserTypes?: ('tenant' | 'manager' | 'vendor' | 'admin')[];
  placeholder?: string;
  disabled?: boolean;
}

const RecipientSelector: React.FC<RecipientSelectorProps> = ({
  selectedRecipients,
  onRecipientsChange,
  maxRecipients,
  allowGroups = true,
  allowProperties = true,
  filterUserTypes,
  placeholder = "Select recipients...",
  disabled = false,
}) => {
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedProperty, setExpandedProperty] = useState<string | null>(null);

  // Mock data - in real app, this would come from API
  useEffect(() => {
    const mockUsers: User[] = [
      {
        id: '1',
        name: 'John Smith',
        email: 'john.smith@example.com',
        type: 'tenant',
        propertyId: '1',
        propertyName: 'Sunset Apartments',
        unitId: '101',
        unitNumber: 'A101',
        isActive: true,
      },
      {
        id: '2',
        name: 'Jane Manager',
        email: 'jane.manager@leasemax.com',
        type: 'manager',
        isActive: true,
      },
      {
        id: '3',
        name: 'Bob Maintenance',
        email: 'bob.maintenance@vendor.com',
        type: 'vendor',
        isActive: true,
      },
    ];

    const mockProperties: Property[] = [
      {
        id: '1',
        name: 'Sunset Apartments',
        address: '123 Main St',
        unitCount: 50,
        tenantCount: 45,
      },
      {
        id: '2',
        name: 'Ocean View Complex',
        address: '456 Ocean Dr',
        unitCount: 30,
        tenantCount: 28,
      },
    ];

    const mockGroups: Group[] = [
      {
        id: '1',
        name: 'All Tenants',
        description: 'All active tenants',
        memberCount: 150,
        type: 'custom',
      },
      {
        id: '2',
        name: 'Property Managers',
        description: 'All property managers',
        memberCount: 8,
        type: 'custom',
      },
    ];

    setUsers(filterUserTypes ? mockUsers.filter(u => filterUserTypes.includes(u.type)) : mockUsers);
    setProperties(mockProperties);
    setGroups(mockGroups);
  }, [filterUserTypes]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    setSearchQuery('');
  };

  const addRecipient = (recipient: ConversationParticipant) => {
    if (maxRecipients && selectedRecipients.length >= maxRecipients) {
      setError(`Maximum ${maxRecipients} recipients allowed`);
      return;
    }

    if (selectedRecipients.some(r => r.id === recipient.id)) {
      return; // Already selected
    }

    const updatedRecipients = [...selectedRecipients, recipient];
    onRecipientsChange(updatedRecipients);
    setError(null);
  };

  const removeRecipient = (recipientId: string) => {
    const updatedRecipients = selectedRecipients.filter(r => r.id !== recipientId);
    onRecipientsChange(updatedRecipients);
  };

  const addUsersFromProperty = (property: Property) => {
    const propertyUsers = users.filter(u => u.propertyId === property.id);
    const newRecipients: ConversationParticipant[] = propertyUsers
      .filter(u => !selectedRecipients.some(r => r.id === u.id))
      .map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        type: u.type,
        avatar: u.avatar,
        isActive: u.isActive,
      }));

    if (maxRecipients && selectedRecipients.length + newRecipients.length > maxRecipients) {
      setError(`Adding ${newRecipients.length} recipients would exceed maximum of ${maxRecipients}`);
      return;
    }

    onRecipientsChange([...selectedRecipients, ...newRecipients]);
  };

  const addUsersFromGroup = (group: Group) => {
    // In real app, this would fetch group members from API
    setError('Group selection not implemented yet');
  };

  const filteredUsers = users.filter(user =>
    user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProperties = properties.filter(property =>
    property.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    property.address.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredGroups = groups.filter(group =>
    group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (group.description && group.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const getUserIcon = (type: string) => {
    switch (type) {
      case 'manager':
        return <BusinessIcon />;
      case 'vendor':
        return <BusinessIcon color="secondary" />;
      case 'admin':
        return <BusinessIcon color="error" />;
      default:
        return <PersonIcon />;
    }
  };

  const renderSelectedRecipients = () => (
    <Box sx={{ mb: 2 }}>
      <Typography variant="subtitle2" gutterBottom>
        Selected Recipients ({selectedRecipients.length}
        {maxRecipients && `/${maxRecipients}`})
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {selectedRecipients.map((recipient) => (
          <Chip
            key={recipient.id}
            avatar={
              <Avatar sx={{ width: 24, height: 24 }}>
                {recipient.avatar ? (
                  <img src={recipient.avatar} alt={recipient.name} />
                ) : (
                  recipient.name.charAt(0)
                )}
              </Avatar>
            }
            label={recipient.name}
            onDelete={() => removeRecipient(recipient.id)}
            disabled={disabled}
            deleteIcon={<ClearIcon />}
          />
        ))}
      </Box>
    </Box>
  );

  const renderUsersList = () => (
    <List>
      {filteredUsers.map((user) => (
        <ListItem
          key={user.id}
          button
          onClick={() => addRecipient({
            id: user.id,
            name: user.name,
            email: user.email,
            type: user.type,
            avatar: user.avatar,
            isActive: user.isActive,
          })}
          disabled={disabled || selectedRecipients.some(r => r.id === user.id)}
        >
          <ListItemAvatar>
            <Avatar>
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} />
              ) : (
                getUserIcon(user.type)
              )}
            </Avatar>
          </ListItemAvatar>
          <ListItemText
            primary={user.name}
            secondary={
              <Box>
                <Typography variant="body2" color="text.secondary">
                  {user.email}
                </Typography>
                {user.propertyName && (
                  <Typography variant="caption" color="text.secondary">
                    {user.propertyName}
                    {user.unitNumber && ` • Unit ${user.unitNumber}`}
                  </Typography>
                )}
              </Box>
            }
          />
          <Checkbox
            checked={selectedRecipients.some(r => r.id === user.id)}
            disabled={disabled}
          />
        </ListItem>
      ))}
    </List>
  );

  const renderPropertiesList = () => (
    <List>
      {filteredProperties.map((property) => (
        <Box key={property.id}>
          <ListItem
            button
            onClick={() => setExpandedProperty(
              expandedProperty === property.id ? null : property.id
            )}
          >
            <ListItemAvatar>
              <Avatar>
                <HomeIcon />
              </Avatar>
            </ListItemAvatar>
            <ListItemText
              primary={property.name}
              secondary={`${property.address} • ${property.tenantCount} tenants`}
            />
            <Button
              size="small"
              variant="outlined"
              onClick={(e) => {
                e.stopPropagation();
                addUsersFromProperty(property);
              }}
              disabled={disabled}
            >
              Add All
            </Button>
            <IconButton>
              {expandedProperty === property.id ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            </IconButton>
          </ListItem>
          <Collapse in={expandedProperty === property.id}>
            <Box sx={{ pl: 2 }}>
              {users
                .filter(u => u.propertyId === property.id)
                .map((user) => (
                  <ListItem
                    key={user.id}
                    button
                    onClick={() => addRecipient({
                      id: user.id,
                      name: user.name,
                      email: user.email,
                      type: user.type,
                      avatar: user.avatar,
                      isActive: user.isActive,
                    })}
                    disabled={disabled || selectedRecipients.some(r => r.id === user.id)}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ width: 32, height: 32 }}>
                        {user.name.charAt(0)}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={user.name}
                      secondary={`Unit ${user.unitNumber} • ${user.email}`}
                    />
                    <Checkbox
                      checked={selectedRecipients.some(r => r.id === user.id)}
                      disabled={disabled}
                    />
                  </ListItem>
                ))}
            </Box>
          </Collapse>
        </Box>
      ))}
    </List>
  );

  const renderGroupsList = () => (
    <List>
      {filteredGroups.map((group) => (
        <ListItem
          key={group.id}
          button
          onClick={() => addUsersFromGroup(group)}
          disabled={disabled}
        >
          <ListItemAvatar>
            <Avatar>
              <GroupIcon />
            </Avatar>
          </ListItemAvatar>
          <ListItemText
            primary={group.name}
            secondary={`${group.description} • ${group.memberCount} members`}
          />
          <Button
            size="small"
            variant="outlined"
            disabled={disabled}
          >
            Add Group
          </Button>
        </ListItem>
      ))}
    </List>
  );

  return (
    <Paper sx={{ p: 2 }}>
      {renderSelectedRecipients()}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <TextField
        fullWidth
        variant="outlined"
        placeholder="Search recipients..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        InputProps={{
          startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
        }}
        sx={{ mb: 2 }}
        disabled={disabled}
      />

      <Tabs
        value={tabValue}
        onChange={handleTabChange}
        variant="scrollable"
        scrollButtons="auto"
      >
        <Tab label="Individual Users" />
        {allowProperties && <Tab label="Properties" />}
        {allowGroups && <Tab label="Groups" />}
      </Tabs>

      <Box sx={{ mt: 2, maxHeight: 400, overflow: 'auto' }}>
        {tabValue === 0 && renderUsersList()}
        {tabValue === 1 && allowProperties && renderPropertiesList()}
        {tabValue === 2 && allowGroups && renderGroupsList()}
      </Box>

      {selectedRecipients.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
          <Typography variant="body2">
            Select recipients to start a conversation
          </Typography>
        </Box>
      )}
    </Paper>
  );
};

export default RecipientSelector;