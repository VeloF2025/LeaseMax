// 🟢 WORKING: Search modal for searching messages and conversations

import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  Box,
  Chip,
  IconButton,
  Skeleton,
  Divider,
  Tabs,
  Tab,
  Alert,
} from '@mui/material';
import {
  Search as SearchIcon,
  Close as CloseIcon,
  Message as MessageIcon,
  Person as PersonIcon,
  Description as DocumentIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { useDebounce } from '@/hooks/useDebounce';

import { messageApi, documentApi } from '@/services/api/communicationsApi';
import type { Message, Conversation, Document } from '@/types/communications';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onResultSelect: (result: {
    type: 'conversation' | 'message' | 'document';
    data: any;
  }) => void;
}

interface SearchResult {
  type: 'conversation' | 'message' | 'document';
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
  icon: React.ReactNode;
  data: any;
}

const SearchResultSkeleton: React.FC = () => (
  <List>
    {Array.from({ length: 5 }).map((_, index) => (
      <ListItem key={index}>
        <ListItemAvatar>
          <Skeleton variant="circular" width={40} height={40} />
        </ListItemAvatar>
        <ListItemText
          primary={<Skeleton variant="text" width="60%" />}
          secondary={<Skeleton variant="text" width="80%" />}
        />
      </ListItem>
    ))}
  </List>
);

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  onResultSelect,
}) => {
  const [query, setQuery] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const debouncedQuery = useDebounce(query, 300);

  // Search messages
  const {
    data: messagesData,
    isLoading: messagesLoading,
  } = useQuery({
    queryKey: ['searchMessages', debouncedQuery],
    queryFn: () => messageApi.searchMessages(debouncedQuery),
    enabled: open && debouncedQuery.length >= 2,
  });

  // Search documents
  const {
    data: documentsData,
    isLoading: documentsLoading,
  } = useQuery({
    queryKey: ['searchDocuments', debouncedQuery],
    queryFn: () => documentApi.searchDocuments(debouncedQuery),
    enabled: open && debouncedQuery.length >= 2,
  });

  // Transform results
  const allResults = useMemo(() => {
    const results: SearchResult[] = [];

    // Add message results
    if (messagesData?.data.results) {
      messagesData.data.results.forEach((message: Message) => {
        results.push({
          type: 'message',
          id: message.id,
          title: `Message from ${message.senderName}`,
          subtitle: message.content,
          timestamp: message.timestamp,
          icon: <MessageIcon />,
          data: message,
        });
      });
    }

    // Add document results
    if (documentsData?.data.results) {
      documentsData.data.results.forEach((document: Document) => {
        results.push({
          type: 'document',
          id: document.id,
          title: document.name,
          subtitle: document.description || 'Document',
          timestamp: document.uploadedAt,
          icon: <DocumentIcon />,
          data: document,
        });
      });
    }

    // Sort by timestamp (most recent first)
    return results.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [messagesData, documentsData]);

  const filteredResults = useMemo(() => {
    if (tabValue === 0) return allResults;
    
    const types = ['all', 'message', 'document'];
    const selectedType = types[tabValue];
    
    if (selectedType === 'all') return allResults;
    return allResults.filter(result => result.type === selectedType);
  }, [allResults, tabValue]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setTabValue(0);
    }
  }, [open]);

  const handleResultClick = (result: SearchResult) => {
    onResultSelect({
      type: result.type,
      data: result.data,
    });
  };

  const getResultIcon = (result: SearchResult) => {
    switch (result.type) {
      case 'message':
        return <MessageIcon color="primary" />;
      case 'document':
        return <DocumentIcon color="secondary" />;
      default:
        return <PersonIcon />;
    }
  };

  const getResultTypeLabel = (type: string) => {
    switch (type) {
      case 'message':
        return 'Message';
      case 'document':
        return 'Document';
      default:
        return 'Result';
    }
  };

  const isLoading = messagesLoading || documentsLoading;
  const hasQuery = debouncedQuery.length >= 2;
  const hasResults = filteredResults.length > 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: { height: '80vh', maxHeight: 600 },
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <SearchIcon color="primary" />
          <Typography variant="h6" sx={{ flex: 1 }}>
            Search Messages & Documents
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ p: 0 }}>
        {/* Search Input */}
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <TextField
            fullWidth
            placeholder="Search messages, documents..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
              endAdornment: query && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => setQuery('')}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Box>

        {/* Filter Tabs */}
        {hasQuery && (
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs
              value={tabValue}
              onChange={(e, newValue) => setTabValue(newValue)}
              variant="fullWidth"
            >
              <Tab label={`All (${allResults.length})`} />
              <Tab label={`Messages (${allResults.filter(r => r.type === 'message').length})`} />
              <Tab label={`Documents (${allResults.filter(r => r.type === 'document').length})`} />
            </Tabs>
          </Box>
        )}

        {/* Results */}
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          {!hasQuery ? (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                p: 4,
                color: 'text.secondary',
              }}
            >
              <SearchIcon sx={{ fontSize: 64, mb: 2, opacity: 0.5 }} />
              <Typography variant="h6" gutterBottom>
                Search your messages and documents
              </Typography>
              <Typography variant="body2" textAlign="center">
                Enter at least 2 characters to start searching
              </Typography>
            </Box>
          ) : isLoading ? (
            <SearchResultSkeleton />
          ) : hasResults ? (
            <List sx={{ py: 0 }}>
              {filteredResults.map((result, index) => (
                <React.Fragment key={`${result.type}-${result.id}`}>
                  <ListItem
                    button
                    onClick={() => handleResultClick(result)}
                    sx={{ py: 2 }}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ bgcolor: 'grey.100' }}>
                        {getResultIcon(result)}
                      </Avatar>
                    </ListItemAvatar>

                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                          <Typography
                            variant="subtitle2"
                            sx={{ flex: 1 }}
                            noWrap
                          >
                            {result.title}
                          </Typography>
                          
                          <Chip
                            label={getResultTypeLabel(result.type)}
                            size="small"
                            variant="outlined"
                            sx={{ fontSize: '0.7rem', height: 18 }}
                          />
                        </Box>
                      }
                      secondary={
                        <Box>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              mb: 0.5,
                            }}
                          >
                            {result.subtitle}
                          </Typography>
                          
                          <Typography variant="caption" color="text.secondary">
                            {formatDistanceToNow(new Date(result.timestamp), { addSuffix: true })}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItem>
                  
                  {index < filteredResults.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          ) : (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                p: 4,
              }}
            >
              <Alert severity="info" sx={{ mb: 2 }}>
                No results found for "{debouncedQuery}"
              </Alert>
              <Typography variant="body2" color="text.secondary" textAlign="center">
                Try using different keywords or check your spelling
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
};

export default SearchModal;