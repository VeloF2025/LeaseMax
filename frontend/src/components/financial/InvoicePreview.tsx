// 🟢 WORKING: Invoice preview component for displaying invoice details
import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Grid
} from '@mui/material';
import {
  Close as CloseIcon,
  Print as PrintIcon,
  Email as EmailIcon,
  Download as DownloadIcon,
  Edit as EditIcon
} from '@mui/icons-material';
import { Invoice, InvoiceStatus, InvoiceType } from '@/types/financial.types';
import { formatCurrency, formatDate } from '@/utils/format';

interface InvoicePreviewProps {
  invoice: Invoice | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (invoice: Invoice) => void;
  onSend?: (invoice: Invoice) => void;
  onDownload?: (invoice: Invoice) => void;
  onPrint?: (invoice: Invoice) => void;
  readonly?: boolean;
}

const statusConfig: Record<InvoiceStatus, {
  color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  label: string;
}> = {
  [InvoiceStatus.DRAFT]: { color: 'default', label: 'Draft' },
  [InvoiceStatus.SENT]: { color: 'primary', label: 'Sent' },
  [InvoiceStatus.VIEWED]: { color: 'info', label: 'Viewed' },
  [InvoiceStatus.OVERDUE]: { color: 'error', label: 'Overdue' },
  [InvoiceStatus.PAID]: { color: 'success', label: 'Paid' },
  [InvoiceStatus.PARTIALLY_PAID]: { color: 'warning', label: 'Partially Paid' },
  [InvoiceStatus.CANCELLED]: { color: 'default', label: 'Cancelled' },
  [InvoiceStatus.VOIDED]: { color: 'error', label: 'Voided' },
};

const typeLabels: Record<InvoiceType, string> = {
  [InvoiceType.RENT]: 'Rent',
  [InvoiceType.LATE_FEE]: 'Late Fee',
  [InvoiceType.UTILITIES]: 'Utilities',
  [InvoiceType.MAINTENANCE]: 'Maintenance',
  [InvoiceType.PARKING]: 'Parking',
  [InvoiceType.CLEANING]: 'Cleaning',
  [InvoiceType.OTHER]: 'Other',
};

const InvoicePreview: React.FC<InvoicePreviewProps> = ({
  invoice,
  open,
  onClose,
  onEdit,
  onSend,
  onDownload,
  onPrint,
  readonly = false,
}) => {
  if (!invoice) return null;

  const statusInfo = statusConfig[invoice.status];
  const canEdit = !readonly && [InvoiceStatus.DRAFT, InvoiceStatus.SENT].includes(invoice.status);
  const canSend = !readonly && invoice.status === InvoiceStatus.DRAFT;

  const handleEdit = () => {
    onEdit?.(invoice);
    onClose();
  };

  const handleSend = () => {
    onSend?.(invoice);
  };

  const handleDownload = () => {
    onDownload?.(invoice);
  };

  const handlePrint = () => {
    onPrint?.(invoice);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="h6">
              Invoice {invoice.invoice_number}
            </Typography>
            <Box display="flex" alignItems="center" gap={1} mt={1}>
              <Chip
                label={statusInfo.label}
                color={statusInfo.color}
                size="small"
              />
              <Chip
                label={typeLabels[invoice.type]}
                variant="outlined"
                size="small"
              />
            </Box>
          </Box>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {/* Invoice Header */}
        <Grid container spacing={3} mb={3}>
          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Bill To
            </Typography>
            <Typography variant="body1" fontWeight="bold">
              {invoice.tenant_name}
            </Typography>
            {invoice.property_name && (
              <Typography variant="body2" color="text.secondary">
                {invoice.property_name}
              </Typography>
            )}
          </Grid>
          
          <Grid item xs={12} sm={6}>
            <Box textAlign="right">
              <Typography variant="body2" color="text.secondary">
                Issue Date: {formatDate(invoice.issue_date)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Due Date: {formatDate(invoice.due_date)}
              </Typography>
              {invoice.status === InvoiceStatus.PAID && invoice.updated_at && (
                <Typography variant="body2" color="success.main">
                  Paid: {formatDate(invoice.updated_at)}
                </Typography>
              )}
            </Box>
          </Grid>
        </Grid>

        <Divider sx={{ mb: 3 }} />

        {/* Line Items */}
        <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Description</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell align="right">Unit Price</TableCell>
                {invoice.line_items.some(item => item.tax_rate) && (
                  <TableCell align="right">Tax</TableCell>
                )}
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoice.line_items.map((item, index) => (
                <TableRow key={index}>
                  <TableCell>{item.description}</TableCell>
                  <TableCell align="right">{item.quantity}</TableCell>
                  <TableCell align="right">{formatCurrency(item.unit_price)}</TableCell>
                  {invoice.line_items.some(item => item.tax_rate) && (
                    <TableCell align="right">
                      {item.tax_rate ? `${item.tax_rate}%` : '-'}
                    </TableCell>
                  )}
                  <TableCell align="right" fontWeight="medium">
                    {formatCurrency(item.total_amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Totals */}
        <Box display="flex" justifyContent="flex-end" mb={3}>
          <Box width={300}>
            <Box display="flex" justifyContent="space-between" mb={1}>
              <Typography variant="body2">Subtotal:</Typography>
              <Typography variant="body2">{formatCurrency(invoice.subtotal)}</Typography>
            </Box>
            
            {invoice.tax_amount > 0 && (
              <Box display="flex" justifyContent="space-between" mb={1}>
                <Typography variant="body2">Tax:</Typography>
                <Typography variant="body2">{formatCurrency(invoice.tax_amount)}</Typography>
              </Box>
            )}
            
            <Divider sx={{ my: 1 }} />
            
            <Box display="flex" justifyContent="space-between" mb={1}>
              <Typography variant="h6" fontWeight="bold">Total:</Typography>
              <Typography variant="h6" fontWeight="bold">
                {formatCurrency(invoice.total_amount)}
              </Typography>
            </Box>

            {invoice.paid_amount > 0 && (
              <>
                <Box display="flex" justifyContent="space-between" mb={1}>
                  <Typography variant="body2" color="success.main">Paid:</Typography>
                  <Typography variant="body2" color="success.main">
                    -{formatCurrency(invoice.paid_amount)}
                  </Typography>
                </Box>
                
                <Divider sx={{ my: 1 }} />
                
                <Box display="flex" justifyContent="space-between">
                  <Typography variant="subtitle1" fontWeight="bold">
                    Balance Due:
                  </Typography>
                  <Typography 
                    variant="subtitle1" 
                    fontWeight="bold"
                    color={invoice.balance_due > 0 ? 'error.main' : 'success.main'}
                  >
                    {formatCurrency(invoice.balance_due)}
                  </Typography>
                </Box>
              </>
            )}
          </Box>
        </Box>

        {/* Terms and Notes */}
        {(invoice.terms || invoice.notes) && (
          <Box>
            <Divider sx={{ mb: 2 }} />
            
            {invoice.terms && (
              <Box mb={2}>
                <Typography variant="subtitle2" gutterBottom>
                  Payment Terms
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {invoice.terms}
                </Typography>
              </Box>
            )}
            
            {invoice.notes && (
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Notes
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {invoice.notes}
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {/* Recurring Information */}
        {invoice.recurring?.is_recurring && (
          <Box mt={2} p={2} bgcolor="background.default" borderRadius={1}>
            <Typography variant="subtitle2" gutterBottom>
              Recurring Invoice
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Frequency: {invoice.recurring.frequency}
              {invoice.recurring.next_invoice_date && (
                <> • Next invoice: {formatDate(invoice.recurring.next_invoice_date)}</>
              )}
            </Typography>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Box display="flex" justifyContent="space-between" width="100%" p={1}>
          <Box>
            {onPrint && (
              <IconButton onClick={handlePrint} title="Print">
                <PrintIcon />
              </IconButton>
            )}
            {onDownload && (
              <IconButton onClick={handleDownload} title="Download PDF">
                <DownloadIcon />
              </IconButton>
            )}
          </Box>

          <Box display="flex" gap={1}>
            <Button onClick={onClose}>Close</Button>
            
            {canEdit && onEdit && (
              <Button
                startIcon={<EditIcon />}
                onClick={handleEdit}
                variant="outlined"
              >
                Edit
              </Button>
            )}
            
            {canSend && onSend && (
              <Button
                startIcon={<EmailIcon />}
                onClick={handleSend}
                variant="contained"
              >
                Send Invoice
              </Button>
            )}
          </Box>
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default InvoicePreview;