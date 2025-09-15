// 🟢 WORKING: RichTextEditor component for message composition
import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Paper,
  IconButton,
  Toolbar,
  Divider,
  Typography,
  Menu,
  MenuItem,
  Button,
  Popover,
  TextField,
  Chip,
  Tooltip,
  Alert,
} from '@mui/material';
import {
  FormatBold as BoldIcon,
  FormatItalic as ItalicIcon,
  FormatUnderlined as UnderlineIcon,
  FormatListBulleted as BulletListIcon,
  FormatListNumbered as NumberListIcon,
  Link as LinkIcon,
  Image as ImageIcon,
  AttachFile as AttachIcon,
  EmojiEmotions as EmojiIcon,
  FormatQuote as QuoteIcon,
  Code as CodeIcon,
  FormatClear as ClearFormatIcon,
  Undo as UndoIcon,
  Redo as RedoIcon,
  FormatColorText as TextColorIcon,
  FormatColorFill as HighlightIcon,
} from '@mui/icons-material';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  minHeight?: number;
  disabled?: boolean;
  onAttachment?: (files: File[]) => void;
  allowAttachments?: boolean;
  allowImages?: boolean;
  allowEmoji?: boolean;
  autoSave?: boolean;
  templateVariables?: { name: string; label: string }[];
  onTemplateVariableInsert?: (variable: string) => void;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = "Type your message...",
  maxLength,
  minHeight = 200,
  disabled = false,
  onAttachment,
  allowAttachments = true,
  allowImages = true,
  allowEmoji = true,
  autoSave = false,
  templateVariables = [],
  onTemplateVariableInsert,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [textColorAnchor, setTextColorAnchor] = useState<HTMLElement | null>(null);
  const [highlightAnchor, setHighlightAnchor] = useState<HTMLElement | null>(null);
  const [linkAnchor, setLinkAnchor] = useState<HTMLElement | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [variableAnchor, setVariableAnchor] = useState<HTMLElement | null>(null);
  const [characterCount, setCharacterCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Common text colors
  const textColors = [
    '#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00',
    '#FF00FF', '#00FFFF', '#FFA500', '#800080', '#008000'
  ];

  // Common highlight colors
  const highlightColors = [
    'transparent', '#FFFF00', '#00FF00', '#00FFFF', '#FF00FF',
    '#FFA500', '#FF0000', '#0000FF', '#800080', '#008000'
  ];

  const execCommand = (command: string, value?: string) => {
    if (disabled) return;
    document.execCommand(command, false, value);
    updateContent();
  };

  const updateContent = () => {
    if (editorRef.current) {
      const content = editorRef.current.innerHTML;
      const textContent = editorRef.current.textContent || '';
      
      setCharacterCount(textContent.length);
      
      if (maxLength && textContent.length > maxLength) {
        setError(`Maximum ${maxLength} characters exceeded`);
      } else {
        setError(null);
      }
      
      onChange(content);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (disabled) return;
    
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    updateContent();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!onAttachment || disabled) return;
    
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onAttachment(files);
    }
    
    // Clear input
    e.target.value = '';
  };

  const insertLink = () => {
    if (!linkUrl.trim()) return;
    
    execCommand('createLink', linkUrl);
    setLinkUrl('');
    setLinkAnchor(null);
  };

  const insertVariable = (variable: string) => {
    if (editorRef.current && onTemplateVariableInsert) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const variableNode = document.createElement('span');
        variableNode.className = 'template-variable';
        variableNode.style.backgroundColor = '#e3f2fd';
        variableNode.style.padding = '2px 4px';
        variableNode.style.borderRadius = '4px';
        variableNode.textContent = `{{${variable}}}`;
        
        range.deleteContents();
        range.insertNode(variableNode);
        
        // Move cursor after the variable
        range.setStartAfter(variableNode);
        range.setEndAfter(variableNode);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
    
    setVariableAnchor(null);
    updateContent();
  };

  const formatButton = (command: string, icon: React.ReactNode, tooltip: string) => (
    <Tooltip title={tooltip}>
      <IconButton
        size="small"
        onClick={() => execCommand(command)}
        disabled={disabled}
        sx={{
          '&:hover': { backgroundColor: 'action.hover' }
        }}
      >
        {icon}
      </IconButton>
    </Tooltip>
  );

  useEffect(() => {
    if (editorRef.current && value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value;
      setCharacterCount(editorRef.current.textContent?.length || 0);
    }
  }, [value]);

  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      {/* Toolbar */}
      <Toolbar
        variant="dense"
        sx={{
          minHeight: 48,
          backgroundColor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
          gap: 0.5,
        }}
      >
        {formatButton('bold', <BoldIcon />, 'Bold (Ctrl+B)')}
        {formatButton('italic', <ItalicIcon />, 'Italic (Ctrl+I)')}
        {formatButton('underline', <UnderlineIcon />, 'Underline (Ctrl+U)')}
        
        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
        
        <Tooltip title="Text Color">
          <IconButton
            size="small"
            onClick={(e) => setTextColorAnchor(e.currentTarget)}
            disabled={disabled}
          >
            <TextColorIcon />
          </IconButton>
        </Tooltip>
        
        <Tooltip title="Highlight">
          <IconButton
            size="small"
            onClick={(e) => setHighlightAnchor(e.currentTarget)}
            disabled={disabled}
          >
            <HighlightIcon />
          </IconButton>
        </Tooltip>
        
        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
        
        {formatButton('insertUnorderedList', <BulletListIcon />, 'Bullet List')}
        {formatButton('insertOrderedList', <NumberListIcon />, 'Numbered List')}
        {formatButton('formatBlock', <QuoteIcon />, 'Quote')}
        {formatButton('formatBlock', <CodeIcon />, 'Code Block')}
        
        <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
        
        <Tooltip title="Insert Link">
          <IconButton
            size="small"
            onClick={(e) => setLinkAnchor(e.currentTarget)}
            disabled={disabled}
          >
            <LinkIcon />
          </IconButton>
        </Tooltip>
        
        {allowAttachments && (
          <Tooltip title="Attach File">
            <IconButton
              size="small"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
            >
              <AttachIcon />
            </IconButton>
          </Tooltip>
        )}
        
        {allowImages && (
          <Tooltip title="Insert Image">
            <IconButton
              size="small"
              onClick={() => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/*';
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0];
                  if (file && onAttachment) {
                    onAttachment([file]);
                  }
                };
                input.click();
              }}
              disabled={disabled}
            >
              <ImageIcon />
            </IconButton>
          </Tooltip>
        )}
        
        {templateVariables.length > 0 && (
          <Tooltip title="Insert Variable">
            <IconButton
              size="small"
              onClick={(e) => setVariableAnchor(e.currentTarget)}
              disabled={disabled}
            >
              <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                {{}}
              </Typography>
            </IconButton>
          </Tooltip>
        )}
        
        <Box sx={{ flexGrow: 1 }} />
        
        {formatButton('undo', <UndoIcon />, 'Undo (Ctrl+Z)')}
        {formatButton('redo', <RedoIcon />, 'Redo (Ctrl+Y)')}
        {formatButton('removeFormat', <ClearFormatIcon />, 'Clear Formatting')}
      </Toolbar>

      {/* Editor */}
      <Box
        ref={editorRef}
        contentEditable={!disabled}
        onInput={updateContent}
        onPaste={handlePaste}
        sx={{
          minHeight,
          p: 2,
          outline: 'none',
          '&:focus': {
            backgroundColor: 'action.hover',
          },
          '&[contenteditable="false"]': {
            color: 'text.disabled',
            backgroundColor: 'action.disabledBackground',
          },
          '& .template-variable': {
            backgroundColor: 'primary.50',
            border: 1,
            borderColor: 'primary.200',
            borderRadius: 0.5,
            px: 0.5,
            py: 0.25,
            fontSize: '0.875rem',
            fontFamily: 'monospace',
          },
        }}
        dangerouslySetInnerHTML={{ __html: value }}
        data-placeholder={placeholder}
      />

      {/* Status Bar */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          px: 2,
          py: 1,
          backgroundColor: 'background.default',
          borderTop: 1,
          borderColor: 'divider',
          minHeight: 32,
        }}
      >
        <Box>
          {error && (
            <Typography variant="caption" color="error">
              {error}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {maxLength && (
            <Typography
              variant="caption"
              color={characterCount > maxLength ? 'error' : 'text.secondary'}
            >
              {characterCount} / {maxLength}
            </Typography>
          )}
          {autoSave && (
            <Chip
              label="Auto-saved"
              size="small"
              variant="outlined"
              sx={{ height: 20 }}
            />
          )}
        </Box>
      </Box>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileSelect}
        accept={allowImages ? 'image/*,*' : '*'}
      />

      {/* Text Color Menu */}
      <Menu
        anchorEl={textColorAnchor}
        open={Boolean(textColorAnchor)}
        onClose={() => setTextColorAnchor(null)}
      >
        <Box sx={{ p: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.5 }}>
          {textColors.map((color) => (
            <IconButton
              key={color}
              size="small"
              onClick={() => {
                execCommand('foreColor', color);
                setTextColorAnchor(null);
              }}
              sx={{
                width: 24,
                height: 24,
                backgroundColor: color,
                border: 1,
                borderColor: 'divider',
                '&:hover': {
                  transform: 'scale(1.1)',
                },
              }}
            />
          ))}
        </Box>
      </Menu>

      {/* Highlight Color Menu */}
      <Menu
        anchorEl={highlightAnchor}
        open={Boolean(highlightAnchor)}
        onClose={() => setHighlightAnchor(null)}
      >
        <Box sx={{ p: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.5 }}>
          {highlightColors.map((color) => (
            <IconButton
              key={color}
              size="small"
              onClick={() => {
                execCommand('hiliteColor', color);
                setHighlightAnchor(null);
              }}
              sx={{
                width: 24,
                height: 24,
                backgroundColor: color === 'transparent' ? 'white' : color,
                border: 1,
                borderColor: 'divider',
                '&:hover': {
                  transform: 'scale(1.1)',
                },
                ...(color === 'transparent' && {
                  background: 'linear-gradient(45deg, #f0f0f0 25%, transparent 25%), linear-gradient(-45deg, #f0f0f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0f0 75%), linear-gradient(-45deg, transparent 75%, #f0f0f0 75%)',
                  backgroundSize: '4px 4px',
                  backgroundPosition: '0 0, 0 2px, 2px -2px, -2px 0px',
                }),
              }}
            />
          ))}
        </Box>
      </Menu>

      {/* Link Popover */}
      <Popover
        open={Boolean(linkAnchor)}
        anchorEl={linkAnchor}
        onClose={() => setLinkAnchor(null)}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
      >
        <Box sx={{ p: 2, minWidth: 300 }}>
          <Typography variant="subtitle2" gutterBottom>
            Insert Link
          </Typography>
          <TextField
            fullWidth
            size="small"
            label="URL"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                insertLink();
              }
            }}
            sx={{ mb: 2 }}
          />
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button size="small" onClick={() => setLinkAnchor(null)}>
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={insertLink}
              disabled={!linkUrl.trim()}
            >
              Insert
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* Template Variables Menu */}
      <Menu
        anchorEl={variableAnchor}
        open={Boolean(variableAnchor)}
        onClose={() => setVariableAnchor(null)}
        PaperProps={{
          sx: { maxWidth: 250, maxHeight: 300 }
        }}
      >
        {templateVariables.map((variable) => (
          <MenuItem
            key={variable.name}
            onClick={() => insertVariable(variable.name)}
          >
            <Box>
              <Typography variant="body2" fontWeight="medium">
                {variable.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {`{{${variable.name}}}`}
              </Typography>
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
};

export default RichTextEditor;