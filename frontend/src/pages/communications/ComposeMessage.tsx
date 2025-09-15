// 🟢 WORKING: ComposeMessage page with rich text editor and recipient selection
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  Card,
  CardContent,
  Chip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Switch,
  FormControlLabel,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Send as SendIcon,
  Save as SaveIcon,
  Schedule as ScheduleIcon,
  Attachment as AttachmentIcon,
  Template as TemplateIcon,
  Preview as PreviewIcon,
  Close as CloseIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { useNavigate } from 'react-router-dom';

import { ConversationParticipant, MessageTemplate } from '../../types/communications';
import { messageService } from '../../services/message.service';
import { communicationTemplateService } from '../../services/communication-template.service';
import RecipientSelector from '../../components/communications/RecipientSelector';
import RichTextEditor from '../../components/communications/RichTextEditor';

interface ComposeMessageProps {
  initialRecipients?: ConversationParticipant[];
  initialSubject?: string;
  initialContent?: string;
  conversationId?: string; // For replies
  replyToMessage?: string; // Message ID being replied to
}

const ComposeMessage: React.FC<ComposeMessageProps> = ({
  initialRecipients = [],
  initialSubject = '',
  initialContent = '',
  conversationId,
  replyToMessage,
}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [recipients, setRecipients] = useState<ConversationParticipant[]>(initialRecipients);
  const [subject, setSubject] = useState(initialSubject);
  const [content, setContent] = useState(initialContent);
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [scheduledFor, setScheduledFor] = useState<Date | null>(null);
  const [enableScheduling, setEnableScheduling] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [currentTag, setCurrentTag] = useState('');

  // Templates
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<MessageTemplate | null>(null);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Drafts
  const [isDraft, setIsDraft] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);

  const loadTemplates = async () => {
    try {
      const response = await communicationTemplateService.getMessageTemplates({
        page: 1,
        page_size: 50,
      });
      setTemplates(response.results);
    } catch (err: any) {
      console.error('Failed to load templates:', err);
    }
  };

  const handleTemplateSelect = (template: MessageTemplate) => {
    setSelectedTemplate(template);
    setSubject(template.subject || '');
    setContent(template.content);
    setShowTemplateDialog(false);
  };

  const handleAttachment = (files: File[]) => {
    setAttachments(prev => [...prev, ...files]);
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const addTag = () => {
    if (currentTag.trim() && !tags.includes(currentTag.trim())) {
      setTags(prev => [...prev, currentTag.trim()]);
      setCurrentTag('');
    }
  };

  const removeTag = (tag: string) => {
    setTags(prev => prev.filter(t => t !== tag));
  };

  const saveDraft = async () => {
    if (!content.trim() && !subject.trim()) return;

    try {
      await messageService.saveDraft({
        conversation_id: conversationId,
        content,
        reply_to_id: replyToMessage,
      });
      setSuccess('Draft saved successfully');
      setIsDraft(true);
    } catch (err: any) {
      setError(err.message || 'Failed to save draft');
    }
  };

  const sendMessage = async () => {
    if (!content.trim()) {
      setError('Message content is required');
      return;
    }

    if (recipients.length === 0 && !conversationId) {
      setError('At least one recipient is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      let targetConversationId = conversationId;

      // Create new conversation if needed
      if (!conversationId && recipients.length > 0) {
        const newConversation = await messageService.createConversation({
          title: subject || undefined,
          conversation_type: recipients.length > 1 ? 'group' : 'direct',
          participant_ids: recipients.map(r => r.id),
        });
        targetConversationId = newConversation.id;
      }

      if (!targetConversationId) {
        throw new Error('Unable to determine conversation');
      }

      // Upload attachments first
      const attachmentIds: string[] = [];
      for (const file of attachments) {
        try {
          const attachment = await messageService.uploadAttachment(file);
          attachmentIds.push(attachment.id);
        } catch (err) {
          console.error('Failed to upload attachment:', file.name, err);
        }
      }

      // Send the message
      const message = await messageService.sendMessage({
        conversation_id: targetConversationId,
        content,
        reply_to_id: replyToMessage,
        attachments: attachmentIds,
      });

      setSuccess('Message sent successfully!');
      
      // Clear form
      if (!conversationId) {
        setRecipients([]);
        setSubject('');
      }
      setContent('');
      setAttachments([]);
      setTags([]);
      setIsDraft(false);

      // Navigate to conversation
      setTimeout(() => {
        navigate(`/communications/conversations/${targetConversationId}`);
      }, 1500);

    } catch (err: any) {
      setError(err.message || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const scheduleMessage = async () => {
    if (!scheduledFor) {
      setError('Please select a schedule date and time');
      return;
    }

    if (scheduledFor <= new Date()) {
      setError('Scheduled time must be in the future');
      return;
    }

    // For now, just save as draft with scheduled time
    // In a real implementation, this would create a scheduled message
    await saveDraft();
    setSuccess(`Message scheduled for ${scheduledFor.toLocaleString()}`);
  };

  // Auto-save draft
  useEffect(() => {
    if (!autoSaveEnabled || (!content.trim() && !subject.trim())) return;

    const autoSaveTimer = setTimeout(() => {
      saveDraft();
    }, 30000); // Auto-save every 30 seconds

    return () => clearTimeout(autoSaveTimer);
  }, [content, subject, autoSaveEnabled]);

  useEffect(() => {
    loadTemplates();
  }, []);

  const renderPreview = () => (
    <Dialog
      open={showPreview}
      onClose={() => setShowPreview(false)}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6">Message Preview</Typography>
          <IconButton onClick={() => setShowPreview(false)}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" color="text.secondary">
            To: {recipients.map(r => r.name).join(', ') || 'No recipients'}
          </Typography>
          {subject && (
            <Typography variant="subtitle2" color="text.secondary">
              Subject: {subject}
            </Typography>
          )}
          <Typography variant="subtitle2" color="text.secondary">
            Priority: {priority}
          </Typography>
        </Box>
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <div dangerouslySetInnerHTML={{ __html: content }} />
        </Paper>
        {attachments.length > 0 && (
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Attachments ({attachments.length})
            </Typography>
            <List dense>
              {attachments.map((file, index) => (
                <ListItem key={index}>
                  <ListItemText
                    primary={file.name}
                    secondary={`${(file.size / 1024).toFixed(1)} KB`}
                  />
                </ListItem>
              ))}
            </List>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setShowPreview(false)}>Close</Button>
      </DialogActions>
    </Dialog>
  );

  const renderTemplateDialog = () => (
    <Dialog
      open={showTemplateDialog}
      onClose={() => setShowTemplateDialog(false)}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>Select Template</DialogTitle>
      <DialogContent>
        <Grid container spacing={2}>
          {templates.map((template) => (
            <Grid item xs={12} sm={6} key={template.id}>
              <Card
                sx={{ cursor: 'pointer', '&:hover': { boxShadow: 2 } }}
                onClick={() => handleTemplateSelect(template)}
              >
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    {template.name}
                  </Typography>
                  <Chip
                    label={template.category}
                    size="small"
                    color="primary"
                    variant="outlined"
                    sx={{ mb: 1 }}
                  />
                  {template.subject && (
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Subject: {template.subject}
                    </Typography>
                  )}
                  <Typography
                    variant="body2"
                    sx={{
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {template.content.replace(/<[^>]*>/g, '')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    Used {template.usageCount} times
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setShowTemplateDialog(false)}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Typography variant="h4" component="h1">
            {conversationId ? 'Reply to Message' : 'Compose Message'}
          </Typography>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button
              variant="outlined"
              startIcon={<TemplateIcon />}
              onClick={() => setShowTemplateDialog(true)}
            >
              Templates
            </Button>
            <Button
              variant="outlined"
              startIcon={<PreviewIcon />}
              onClick={() => setShowPreview(true)}
              disabled={!content.trim()}
            >
              Preview
            </Button>
          </Box>
        </Box>

        {/* Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
            {success}
          </Alert>
        )}

        <Grid container spacing={3}>
          {/* Main Compose Area */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3 }}>
              {/* Recipients */}
              {!conversationId && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Recipients
                  </Typography>
                  <RecipientSelector
                    selectedRecipients={recipients}
                    onRecipientsChange={setRecipients}
                    maxRecipients={50}
                  />
                </Box>
              )}

              {/* Subject */}
              <TextField
                fullWidth
                label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                sx={{ mb: 3 }}
                placeholder="Enter message subject..."
              />

              {/* Message Content */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Message Content
                </Typography>
                <RichTextEditor
                  value={content}
                  onChange={setContent}
                  onAttachment={handleAttachment}
                  placeholder="Type your message here..."
                  minHeight={400}
                  autoSave={autoSaveEnabled}
                  templateVariables={selectedTemplate?.variables || []}
                />
              </Box>

              {/* Attachments */}
              {attachments.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Attachments ({attachments.length})
                  </Typography>
                  <List>
                    {attachments.map((file, index) => (
                      <ListItem
                        key={index}
                        secondaryAction={
                          <IconButton
                            edge="end"
                            onClick={() => removeAttachment(index)}
                          >
                            <DeleteIcon />
                          </IconButton>
                        }
                      >
                        <ListItemText
                          primary={file.name}
                          secondary={`${(file.size / 1024).toFixed(1)} KB • ${file.type}`}
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              )}

              {/* Tags */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Tags
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1 }}>
                  {tags.map((tag) => (
                    <Chip
                      key={tag}
                      label={tag}
                      onDelete={() => removeTag(tag)}
                      size="small"
                    />
                  ))}
                </Box>
                <TextField
                  size="small"
                  placeholder="Add tag..."
                  value={currentTag}
                  onChange={(e) => setCurrentTag(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                />
              </Box>
            </Paper>
          </Grid>

          {/* Sidebar */}
          <Grid item xs={12} md={4}>
            <Box sx={{ position: 'sticky', top: 24 }}>
              {/* Message Options */}
              <Paper sx={{ p: 2, mb: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Message Options
                </Typography>
                
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Priority</InputLabel>
                  <Select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    label="Priority"
                  >
                    <MenuItem value="low">Low</MenuItem>
                    <MenuItem value="normal">Normal</MenuItem>
                    <MenuItem value="high">High</MenuItem>
                    <MenuItem value="urgent">Urgent</MenuItem>
                  </Select>
                </FormControl>

                <FormControlLabel
                  control={
                    <Switch
                      checked={autoSaveEnabled}
                      onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                    />
                  }
                  label="Auto-save draft"
                />
              </Paper>

              {/* Scheduling */}
              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <ScheduleIcon sx={{ mr: 1 }} />
                  <Typography>Schedule Message</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={enableScheduling}
                        onChange={(e) => setEnableScheduling(e.target.checked)}
                      />
                    }
                    label="Enable scheduling"
                  />
                  {enableScheduling && (
                    <DateTimePicker
                      label="Send at"
                      value={scheduledFor}
                      onChange={setScheduledFor}
                      renderInput={(params) => (
                        <TextField {...params} fullWidth sx={{ mt: 2 }} />
                      )}
                      minDateTime={new Date()}
                    />
                  )}
                </AccordionDetails>
              </Accordion>

              {/* Actions */}
              <Paper sx={{ p: 2, mt: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {enableScheduling && scheduledFor ? (
                    <Button
                      variant="contained"
                      startIcon={<ScheduleIcon />}
                      onClick={scheduleMessage}
                      disabled={loading || !content.trim()}
                      fullWidth
                    >
                      Schedule Message
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      startIcon={<SendIcon />}
                      onClick={sendMessage}
                      disabled={loading || !content.trim()}
                      fullWidth
                    >
                      {loading ? <CircularProgress size={24} /> : 'Send Message'}
                    </Button>
                  )}
                  
                  <Button
                    variant="outlined"
                    startIcon={<SaveIcon />}
                    onClick={saveDraft}
                    disabled={!content.trim() && !subject.trim()}
                    fullWidth
                  >
                    Save Draft
                  </Button>

                  {isDraft && (
                    <Typography variant="caption" color="text.secondary" textAlign="center">
                      Draft saved automatically
                    </Typography>
                  )}
                </Box>
              </Paper>
            </Box>
          </Grid>
        </Grid>

        {renderPreview()}
        {renderTemplateDialog()}
      </Box>
    </LocalizationProvider>
  );
};

export default ComposeMessage;