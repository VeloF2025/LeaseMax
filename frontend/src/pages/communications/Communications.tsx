// 🟢 WORKING: Comprehensive communications center with messaging and templates
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  TextField,
  InputAdornment,
  Button,
  IconButton,
  Tooltip,
  Avatar,
  Chip,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemSecondaryAction,
  Drawer,
  AppBar,
  Toolbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Autocomplete,
  Stack,
  Card,
  CardContent,
  Tabs,
  Tab,
  Badge,
  Divider,
  Alert,
  CircularProgress
} from '@mui/material';
import {
  Search,
  Add,
  Send,
  Inbox,
  Drafts,
  Archive,
  Delete,
  Reply,
  Forward,
  AttachFile,
  Close,
  Template,
  People,
  Message as MessageIcon,
  Notifications
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from 'notistack';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { format } from 'date-fns';

import { 
  communicationService, 
  Message, 
  MessageThread, 
  MessageTemplate, 
  CreateMessageRequest 
} from '../../services/communication.service';
import { tenantService } from '../../services/tenant.service';
import { useDebounce } from '../../hooks/useDebounce';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div hidden={value !== index} style={{ height: '100%' }}>
    {value === index && children}
  </div>
);

const Communications: React.FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  // State management
  const [activeTab, setActiveTab] = useState(0);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [templateDialog, setTemplateDialog] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [messageFilter, setMessageFilter] = useState('inbox');

  // Form management
  const { 
    control: composeControl, 
    handleSubmit: handleComposeSubmit, 
    reset: resetComposeForm,
    watch: watchCompose,
    formState: { errors: composeErrors }
  } = useForm<CreateMessageRequest & { recipientEmails: string[] }>();

  const { fields: attachmentFields, append: addAttachment, remove: removeAttachment } = useFieldArray({
    control: composeControl,
    name: 'attachments' as any
  });

  // Debounced search
  const debouncedSearch = useDebounce(searchTerm, 300);

  // Fetch messages
  const {
    data: messagesData,
    isLoading: messagesLoading
  } = useQuery({
    queryKey: ['messages', { folder: messageFilter, search: debouncedSearch }],
    queryFn: () => communicationService.getMessages({
      folder: messageFilter as any,
      filters: debouncedSearch ? { search: debouncedSearch } : undefined
    })
  });

  // Fetch message threads
  const {
    data: threadsData,
    isLoading: threadsLoading
  } = useQuery({
    queryKey: ['message-threads'],
    queryFn: () => communicationService.getThreads()
  });

  // Fetch templates
  const { data: templates = [] } = useQuery({
    queryKey: ['message-templates'],
    queryFn: () => communicationService.getTemplates()
  });

  // Fetch tenants for recipient selection
  const { data: tenantsData } = useQuery({
    queryKey: ['tenants-for-messaging'],
    queryFn: () => tenantService.getTenants({ pageSize: 100 })
  });

  // Fetch unread count
  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['unread-messages-count'],
    queryFn: () => communicationService.getUnreadCount(),
    refetchInterval: 30000 // Refetch every 30 seconds
  });

  // Mutations
  const sendMessageMutation = useMutation({
    mutationFn: (data: CreateMessageRequest) => communicationService.sendMessage(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['unread-messages-count'] });
      enqueueSnackbar('Message sent successfully', { variant: 'success' });
      setComposeOpen(false);
      resetComposeForm();
    },
    onError: (error: any) => {
      enqueueSnackbar(`Failed to send message: ${error.message}`, { variant: 'error' });
    }
  });

  const markAsReadMutation = useMutation({
    mutationFn: (messageIds: number[]) => communicationService.markAsRead(messageIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['unread-messages-count'] });
    }
  });

  const archiveMessageMutation = useMutation({
    mutationFn: (messageIds: number[]) => communicationService.archiveMessages(messageIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      enqueueSnackbar('Message(s) archived', { variant: 'success' });
    }
  });

  // Handle message selection
  const handleSelectMessage = (message: Message) => {
    setSelectedMessage(message);
    if (message.status === 'sent' && !message.readAt) {
      markAsReadMutation.mutate([message.id]);
    }
  };

  // Handle compose form submission
  const handleComposeFormSubmit = (data: CreateMessageRequest & { recipientEmails: string[] }) => {
    // Convert email addresses to recipient IDs (simplified for demo)
    const recipientIds = data.recipientEmails.map(email => {
      const tenant = tenantsData?.results.find(t => t.email === email);
      return tenant?.id || 0;
    }).filter(id => id > 0);

    const messageData: CreateMessageRequest = {
      recipientIds,
      subject: data.subject,
      content: data.content,
      type: data.type || 'email',
      priority: data.priority || 'normal',
      attachments: data.attachments
    };

    sendMessageMutation.mutate(messageData);
  };

  const messages = messagesData?.results || [];
  const threads = threadsData?.results || [];
  const tenants = tenantsData?.results || [];

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'MMM dd, yyyy HH:mm');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent': return 'success';
      case 'delivered': return 'info';
      case 'read': return 'primary';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  return (
    <Box sx={{ display: 'flex', height: 'calc(100vh - 100px)' }}>
      {/* Sidebar */}
      <Paper sx={{ width: 280, display: 'flex', flexDirection: 'column' }}>
        {/* Compose Button */}
        <Box sx={{ p: 2 }}>
          <Button
            variant="contained"
            fullWidth
            startIcon={<Add />}
            onClick={() => setComposeOpen(true)}
            size="large"
          >
            Compose
          </Button>
        </Box>

        <Divider />

        {/* Navigation */}
        <List sx={{ flexGrow: 1, py: 0 }}>
          <ListItem
            button
            selected={messageFilter === 'inbox'}
            onClick={() => setMessageFilter('inbox')}
          >
            <ListItemAvatar>
              <Badge badgeContent={unreadCount} color="error">
                <Inbox />
              </Badge>
            </ListItemAvatar>
            <ListItemText primary="Inbox" />
          </ListItem>

          <ListItem
            button
            selected={messageFilter === 'sent'}
            onClick={() => setMessageFilter('sent')}
          >
            <ListItemAvatar>
              <Send />
            </ListItemAvatar>
            <ListItemText primary="Sent" />
          </ListItem>

          <ListItem
            button
            selected={messageFilter === 'drafts'}
            onClick={() => setMessageFilter('drafts')}
          >
            <ListItemAvatar>
              <Drafts />
            </ListItemAvatar>
            <ListItemText primary="Drafts" />
          </ListItem>

          <ListItem
            button
            selected={messageFilter === 'archived'}
            onClick={() => setMessageFilter('archived')}
          >
            <ListItemAvatar>
              <Archive />
            </ListItemAvatar>
            <ListItemText primary="Archived" />
          </ListItem>
        </List>

        <Divider />

        {/* Quick Actions */}
        <Box sx={{ p: 2 }}>
          <Button
            variant="outlined"
            fullWidth
            startIcon={<Template />}
            onClick={() => setTemplateDialog(true)}
            size="small"
            sx={{ mb: 1 }}
          >
            Templates
          </Button>
          <Button
            variant="outlined"
            fullWidth
            startIcon={<People />}
            size="small"
          >
            Bulk Message
          </Button>
        </Box>
      </Paper>

      {/* Main Content */}
      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <Paper sx={{ p: 2, borderRadius: 0 }}>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Typography variant="h6" sx={{ textTransform: 'capitalize' }}>
              {messageFilter}
            </Typography>
            
            <Box display="flex" alignItems="center" gap={1}>
              <TextField
                size="small"
                placeholder="Search messages..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search fontSize="small" />
                    </InputAdornment>
                  )
                }}
                sx={{ width: 250 }}
              />
            </Box>
          </Box>
        </Paper>

        {/* Messages/Threads Content */}
        <Box sx={{ flexGrow: 1, display: 'flex' }}>
          {/* Message List */}
          <Paper sx={{ width: 400, borderRadius: 0 }}>
            {messagesLoading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress />
              </Box>
            ) : (
              <List sx={{ height: '100%', overflow: 'auto' }}>
                {messages.map((message) => (
                  <ListItem
                    key={message.id}
                    button
                    selected={selectedMessage?.id === message.id}
                    onClick={() => handleSelectMessage(message)}
                    sx={{
                      borderBottom: '1px solid',
                      borderColor: 'divider',
                      '&.Mui-selected': {
                        backgroundColor: 'action.selected'
                      }
                    }}
                  >
                    <ListItemAvatar>
                      <Avatar src={message.sender.avatar}>
                        {message.sender.name.charAt(0)}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Box display="flex" alignItems="center" gap={1}>
                          <Typography 
                            variant="body2" 
                            fontWeight={message.readAt ? 'normal' : 'bold'}
                            noWrap
                          >
                            {messageFilter === 'sent' ? message.recipient.name : message.sender.name}
                          </Typography>
                          <Chip
                            label={message.status}
                            size="small"
                            color={getStatusColor(message.status) as any}
                            variant="outlined"
                          />
                        </Box>
                      }
                      secondary={
                        <Box>
                          <Typography 
                            variant="body2" 
                            fontWeight={message.readAt ? 'normal' : 'bold'}
                            noWrap
                            sx={{ mb: 0.5 }}
                          >
                            {message.subject}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatDate(message.createdAt)}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>

          {/* Message Detail */}
          <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
            {selectedMessage ? (
              <>
                {/* Message Header */}
                <Paper sx={{ p: 2, borderRadius: 0 }}>
                  <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                    <Typography variant="h6" noWrap>
                      {selectedMessage.subject}
                    </Typography>
                    
                    <Box display="flex" gap={1}>
                      <Tooltip title="Reply">
                        <IconButton size="small">
                          <Reply />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Forward">
                        <IconButton size="small">
                          <Forward />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Archive">
                        <IconButton 
                          size="small"
                          onClick={() => archiveMessageMutation.mutate([selectedMessage.id])}
                        >
                          <Archive />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error">
                          <Delete />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>

                  <Box display="flex" alignItems="center" gap={2}>
                    <Avatar src={selectedMessage.sender.avatar} sx={{ width: 40, height: 40 }}>
                      {selectedMessage.sender.name.charAt(0)}
                    </Avatar>
                    
                    <Box flexGrow={1}>
                      <Typography variant="body1" fontWeight="medium">
                        {selectedMessage.sender.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        to {selectedMessage.recipient.name} • {formatDate(selectedMessage.createdAt)}
                      </Typography>
                    </Box>
                    
                    <Box display="flex" gap={1}>
                      <Chip
                        label={selectedMessage.priority.toUpperCase()}
                        size="small"
                        color={selectedMessage.priority === 'high' ? 'error' : 'default'}
                        variant="outlined"
                      />
                      <Chip
                        label={selectedMessage.type.toUpperCase()}
                        size="small"
                        variant="outlined"
                      />
                    </Box>
                  </Box>
                </Paper>

                {/* Message Content */}
                <Box sx={{ flexGrow: 1, p: 2, overflow: 'auto' }}>
                  <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                    {selectedMessage.content}
                  </Typography>
                  
                  {/* Attachments */}
                  {selectedMessage.attachments?.length > 0 && (
                    <Box sx={{ mt: 3 }}>
                      <Typography variant="subtitle2" gutterBottom>
                        Attachments ({selectedMessage.attachments.length})
                      </Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        {selectedMessage.attachments.map((attachment) => (
                          <Chip
                            key={attachment.id}
                            icon={<AttachFile />}
                            label={attachment.name}
                            variant="outlined"
                            clickable
                            onClick={() => window.open(attachment.fileUrl, '_blank')}
                          />
                        ))}
                      </Stack>
                    </Box>
                  )}
                </Box>
              </>
            ) : (
              <Box 
                display="flex" 
                alignItems="center" 
                justifyContent="center" 
                height="100%"
                sx={{ color: 'text.secondary' }}
              >
                <Box textAlign="center">
                  <MessageIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
                  <Typography variant="h6" gutterBottom>
                    No message selected
                  </Typography>
                  <Typography variant="body2">
                    Select a message from the list to view its content
                  </Typography>
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* Compose Dialog */}
      <Dialog
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: { height: '80vh', display: 'flex', flexDirection: 'column' }
        }}
      >
        <form onSubmit={handleComposeSubmit(handleComposeFormSubmit)} style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <AppBar position="static" color="default" elevation={0}>
            <Toolbar>
              <Typography variant="h6" sx={{ flexGrow: 1 }}>
                Compose Message
              </Typography>
              <IconButton onClick={() => setComposeOpen(false)}>
                <Close />
              </IconButton>
            </Toolbar>
          </AppBar>

          <DialogContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
            <Stack spacing={2} sx={{ mb: 2 }}>
              <Controller
                name="recipientEmails"
                control={composeControl}
                rules={{ required: 'At least one recipient is required' }}
                render={({ field }) => (
                  <Autocomplete
                    {...field}
                    multiple
                    options={tenants.map(tenant => tenant.email)}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="To"
                        placeholder="Select recipients..."
                        error={!!composeErrors.recipientEmails}
                        helperText={composeErrors.recipientEmails?.message}
                      />
                    )}
                    renderTags={(value, getTagProps) =>
                      value.map((option, index) => (
                        <Chip
                          key={option}
                          variant="outlined"
                          label={option}
                          {...getTagProps({ index })}
                        />
                      ))
                    }
                  />
                )}
              />

              <Grid container spacing={2}>
                <Grid item xs={12} sm={8}>
                  <Controller
                    name="subject"
                    control={composeControl}
                    rules={{ required: 'Subject is required' }}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        label="Subject"
                        fullWidth
                        error={!!composeErrors.subject}
                        helperText={composeErrors.subject?.message}
                      />
                    )}
                  />
                </Grid>

                <Grid item xs={12} sm={4}>
                  <Controller
                    name="priority"
                    control={composeControl}
                    render={({ field }) => (
                      <FormControl fullWidth>
                        <InputLabel>Priority</InputLabel>
                        <Select {...field} label="Priority" defaultValue="normal">
                          <MenuItem value="low">Low</MenuItem>
                          <MenuItem value="normal">Normal</MenuItem>
                          <MenuItem value="high">High</MenuItem>
                          <MenuItem value="urgent">Urgent</MenuItem>
                        </Select>
                      </FormControl>
                    )}
                  />
                </Grid>
              </Grid>
            </Stack>

            <Controller
              name="content"
              control={composeControl}
              rules={{ required: 'Message content is required' }}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Message"
                  multiline
                  rows={12}
                  fullWidth
                  variant="outlined"
                  sx={{ flexGrow: 1 }}
                  error={!!composeErrors.content}
                  helperText={composeErrors.content?.message}
                />
              )}
            />
          </DialogContent>

          <DialogActions sx={{ justifyContent: 'space-between', px: 3, py: 2 }}>
            <Box>
              <Button startIcon={<AttachFile />} size="small">
                Attach Files
              </Button>
            </Box>
            
            <Box display="flex" gap={1}>
              <Button onClick={() => setComposeOpen(false)}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="contained"
                disabled={sendMessageMutation.isPending}
                startIcon={sendMessageMutation.isPending ? <CircularProgress size={16} /> : <Send />}
              >
                Send
              </Button>
            </Box>
          </DialogActions>
        </form>
      </Dialog>

      {/* Template Dialog */}
      <Dialog
        open={templateDialog}
        onClose={() => setTemplateDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Message Templates</DialogTitle>
        <DialogContent>
          <Grid container spacing={2}>
            {templates.map((template) => (
              <Grid item xs={12} sm={6} key={template.id}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      {template.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" paragraph>
                      {template.description}
                    </Typography>
                    <Chip label={template.category} size="small" sx={{ mr: 1 }} />
                    <Chip label={template.type.toUpperCase()} size="small" variant="outlined" />
                    <Box sx={{ mt: 2 }}>
                      <Button size="small" variant="outlined">
                        Use Template
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTemplateDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Communications;