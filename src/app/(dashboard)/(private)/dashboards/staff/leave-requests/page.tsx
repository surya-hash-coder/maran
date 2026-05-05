'use client'

import { useEffect, useState } from 'react'
import axios from 'axios'
import { useAuth } from '@/contexts/AuthContext'

import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Paper,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  MenuItem,
  InputAdornment,
  IconButton,
  Menu,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TablePagination,
  TableContainer,
  CircularProgress,
  Backdrop
} from '@mui/material'

import {
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Check,
  X,
  MoreVertical,
  Pencil,
  Trash2,
  RefreshCcw
} from 'lucide-react'
import { toast } from 'react-toastify'

export default function LeaveRequestPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [leaves, setLeaves] = useState<any[]>([])
  const [stats, setStats] = useState({
    totalLeaves: 0,
    pending: 0,
    approved: 0,
    rejected: 0
  })
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [total, setTotal] = useState(0)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Loading states for actions
  const [actionLoading, setActionLoading] = useState<{
    type: 'approve' | 'reject' | 'delete' | null
    id: number | null
  }>({ type: null, id: null })

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [selectedForMenu, setSelectedForMenu] = useState<any>(null)

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, leave: any) => {
    setAnchorEl(event.currentTarget)
    setSelectedForMenu(leave)
  }
  const handleCloseMenu = () => {
    setAnchorEl(null)
    setSelectedForMenu(null)
  }

  const handleResetFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setPage(0)
    setRowsPerPage(10)

    setTimeout(() => {
      fetchLeaves()
    }, 0)
  }

  const fetchLeaves = async () => {
    try {
      setLoading(true)
      const res = await axios.get('/api/leave-requests', {
        params: {
          search,
          status: statusFilter,
          page: page + 1,
          limit: rowsPerPage
        }
      })

      setTotal(res.data.total)
      setLeaves(res.data.data)
      setStats(res.data.stats)
    } catch (error) {
      console.error('Error to fetch requested leaves:', error)
      toast.error('Failed to fetch request leaves')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLeaves()
  }, [page, rowsPerPage, search, statusFilter])

  const handleApprove = async (id: number) => {
    try {
      setActionLoading({ type: 'approve', id })

      await axios.patch('/api/leave-requests', {
        id,
        requestStatus: 1,
        userId: user?.id
      })

      toast.success('Leave request approved successfully')
      fetchLeaves()
    } catch (error: any) {
      console.error('Error approving leave:', error)
      toast.error(error?.response?.data?.message || 'Failed to approve leave request')
    } finally {
      setActionLoading({ type: null, id: null })
    }
  }

  const handleReject = async (id: number) => {
    try {
      setActionLoading({ type: 'reject', id })

      await axios.patch('/api/leave-requests', {
        id,
        requestStatus: 2,
        userId: user?.id
      })

      toast.success('Leave request rejected successfully')
      fetchLeaves()
    } catch (error: any) {
      console.error('Error rejecting leave:', error)
      toast.error(error?.response?.data?.message || 'Failed to reject leave request')
    } finally {
      setActionLoading({ type: null, id: null })
    }
  }

  const handleDelete = async () => {
    if (!selectedForMenu) return

    try {
      setActionLoading({ type: 'delete', id: selectedForMenu.id })

      await axios.patch(`/api/leave-requests/`, {
        id: selectedForMenu.id,
        status: false,
        userId: user?.id
      })

      toast.success('Leave request deleted successfully')
      setDeleteOpen(false)
      setSelectedForMenu(null)
      fetchLeaves()
    } catch (error: any) {
      console.error('Error deleting leave:', error)
      toast.error(error?.response?.data?.message || 'Failed to delete leave request')
    } finally {
      setActionLoading({ type: null, id: null })
    }
  }

  const getStatusChip = (status: number) => {
    switch (status) {
      case 0:
        return <Chip label='Pending' color='warning' size='small' />
      case 1:
        return <Chip label='Approved' color='success' size='small' />
      case 2:
        return <Chip label='Rejected' color='error' size='small' />
      default:
        return <Chip label='Unknown' color='default' size='small' />
    }
  }

  const isLoadingAction = (type: 'approve' | 'reject' | 'delete', id: number) => {
    return actionLoading.type === type && actionLoading.id === id
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Loading Backdrop for actions */}
      <Backdrop
        sx={{ color: '#fff', zIndex: (theme) => theme.zIndex.drawer + 1 }}
        open={actionLoading.type !== null}
      >
        <CircularProgress color="inherit" />
      </Backdrop>

      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          mb: 3
        }}
      >
        <Typography variant='h4'>Employee Leave Requests</Typography>
      </Box>

      {/* Stats */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 3 }}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Users size={18} />
                <Typography sx={{ ml: 1 }}>Total Requests</Typography>
              </Box>
              <Typography variant='h4'>{stats.totalLeaves}</Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Clock size={18} />
                <Typography sx={{ ml: 1 }}>Pending</Typography>
              </Box>
              <Typography variant='h4' color='warning.main'>
                {stats.pending}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <CheckCircle2 size={18} />
                <Typography sx={{ ml: 1 }}>Approved</Typography>
              </Box>
              <Typography variant='h4' color='success.main'>
                {stats.approved}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <XCircle size={18} />
                <Typography sx={{ ml: 1 }}>Rejected</Typography>
              </Box>
              <Typography variant='h4' color='error.main'>
                {stats.rejected}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Filters */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              size='small'
              placeholder='Search employee or phone...'
              value={search}
              onChange={e => {
                setSearch(e.target.value)
                setPage(0)
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position='start'>
                    <Search size={18} />
                  </InputAdornment>
                )
              }}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              select
              fullWidth
              size='small'
              label='Status'
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value)
                setPage(0)
              }}
            >
              <MenuItem value='all'>All</MenuItem>
              <MenuItem value='0'>Pending</MenuItem>
              <MenuItem value='1'>Approved</MenuItem>
              <MenuItem value='2'>Rejected</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <Button
              fullWidth
              variant='outlined'
              onClick={handleResetFilters}
              startIcon={loading ? <CircularProgress size={16} /> : <RefreshCcw size={16} />}
              disabled={loading}
            >
              Refresh
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Table */}
      <TableContainer component={Paper} sx={{ overflowX: 'auto' }}>
        <Table sx={{ minWidth: 110 }}>
          <TableHead>
            <TableRow>
              <TableCell>Sl.No</TableCell>
              <TableCell>Employee</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Start Date</TableCell>
              <TableCell>Days</TableCell>
              <TableCell>Reason</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align='center'>Approvements</TableCell>
              <TableCell align='center'>Actions</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {loading && leaves.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align='center'>
                  <CircularProgress size={30} />
                </TableCell>
              </TableRow>
            ) : leaves.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align='center'>
                  No leave requests found
                </TableCell>
              </TableRow>
            ) : (
              leaves.map((leave, index) => (
                <TableRow key={leave.id}>
                  <TableCell>{page * rowsPerPage + index + 1}</TableCell>

                  <TableCell>{leave.employee?.name}</TableCell>
                  <TableCell>{leave.employee?.phone}</TableCell>

                  <TableCell>
                    {new Date(leave.startDate).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </TableCell>

                  <TableCell>{leave.numberOfDays}</TableCell>

                  <TableCell>{leave.reason}</TableCell>

                  <TableCell>{getStatusChip(leave.requestStatus)}</TableCell>

                  <TableCell align='center'>
                    {Number(leave.requestStatus) === 0 && isAdmin && (
                      <>
                        <IconButton
                          color='success'
                          onClick={() => handleApprove(leave.id)}
                          disabled={isLoadingAction('approve', leave.id)}
                        >
                          {isLoadingAction('approve', leave.id) ? (
                            <CircularProgress size={18} />
                          ) : (
                            <Check size={18} />
                          )}
                        </IconButton>

                        <IconButton
                          color='error'
                          onClick={() => handleReject(leave.id)}
                          disabled={isLoadingAction('reject', leave.id)}
                        >
                          {isLoadingAction('reject', leave.id) ? (
                            <CircularProgress size={18} />
                          ) : (
                            <X size={18} />
                          )}
                        </IconButton>
                      </>
                    )}
                    {Number(leave.requestStatus) === 1 && isAdmin && (
                      <>
                        <IconButton color='success' disabled>
                          <Check size={20} />
                        </IconButton>
                      </>
                    )}
                    {Number(leave.requestStatus) === 2 && isAdmin && (
                      <>
                        <IconButton color='error' disabled>
                          <X size={20} />
                        </IconButton>
                      </>
                    )}
                  </TableCell>

                  <TableCell align='center'>
                    <IconButton
                      size='small'
                      onClick={e => handleMenuOpen(e, leave)}
                      disabled={isLoadingAction('delete', leave.id)}
                    >
                      <MoreVertical size={18} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component='div'
          count={total}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          onRowsPerPageChange={e => {
            setRowsPerPage(parseInt(e.target.value, 10))
            setPage(0)
          }}
        />
      </TableContainer>

      {/* Action Menu */}
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleCloseMenu}>
        <MenuItem
          onClick={() => {
            setDeleteOpen(true)
            handleCloseMenu()
          }}
          sx={{ color: 'error.main' }}
        >
          <Trash2 size={16} style={{ marginRight: 8 }} /> Delete
        </MenuItem>
      </Menu>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Delete Leave Request</DialogTitle>
        <DialogContent>
          Are you sure you want to delete this leave request?
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)} disabled={actionLoading.type === 'delete'}>
            Cancel
          </Button>
          <Button
            color='error'
            variant='contained'
            onClick={handleDelete}
            disabled={actionLoading.type === 'delete'}
          >
            {actionLoading.type === 'delete' ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
