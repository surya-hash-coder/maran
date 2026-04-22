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
  TableContainer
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

    // optional immediate fetch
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
    await axios.patch('/api/leave-requests', {
      id,
      requestStatus: 1,
      userId: user?.id
    })

    fetchLeaves()
  }

  const handleReject = async (id: number) => {
    await axios.patch('/api/leave-requests', {
      id,
      requestStatus: 2,
      userId: user?.id
    })

    fetchLeaves()
  }

  const handleDelete = async () => {
    console.log('selected', selectedForMenu)
    if (!selectedForMenu) return
    await axios.patch(`/api/leave-requests/`, {
      id: selectedForMenu.id,
      status: false,
      userId: user?.id
    })
    setDeleteOpen(false)
    setSelectedForMenu(null)
    fetchLeaves()
  }

  const getStatusChip = (status: number) => {
    switch (status) {
      case 0:
        return <Chip label='Pending' color='warning' size='small' />
      case 1:
        return <Chip label='Approved' color='success' size='small' />
      case 2:
        return <Chip label='Rejected' color='error' size='small' />
    }
  }

  return (
    <Box sx={{ p: 3 }}>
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
            <Button fullWidth variant='outlined' onClick={handleResetFilters} startIcon={<RefreshCcw size={16} />}>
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
            {leaves.length === 0 ? (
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
                        <IconButton color='success' onClick={() => handleApprove(leave.id)}>
                          <Check size={18} />
                        </IconButton>

                        <IconButton color='error' onClick={() => handleReject(leave.id)}>
                          <X size={18} />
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
                    <IconButton size='small' onClick={e => handleMenuOpen(e, leave)}>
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
      {/* <Dialog open={editOpen} onClose={() => setEditOpen(false)} maxWidth='sm' fullWidth>
        <DialogTitle>Edit Leave Request</DialogTitle>

        <DialogContent>
          <TextField
            fullWidth
            label='Start Date'
            type='date'
            value={editData.startDate}
            onChange={e => setEditData({ ...editData, startDate: e.target.value })}
            margin='normal'
            InputLabelProps={{ shrink: true }}
          />

          <TextField
            fullWidth
            label='Number of Days'
            type='number'
            value={editData.numberOfDays}
            onChange={e =>
              setEditData({
                ...editData,
                numberOfDays: Math.max(1, Number(e.target.value))
              })
            }
            margin='normal'
            inputProps={{ min: 1 }}
          />

          <TextField
            select
            fullWidth
            label='Request Status'
            value={editData.requestStatus}
            onChange={e =>
              setEditData({
                ...editData,
                requestStatus: Number(e.target.value)
              })
            }
            margin='normal'
          >
            <MenuItem value={0}>Pending</MenuItem>
            <MenuItem value={1}>Approved</MenuItem>
            <MenuItem value={2}>Rejected</MenuItem>
          </TextField>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button variant='contained' onClick={handleUpdate}>
            Update
          </Button>
        </DialogActions>
      </Dialog> */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Delete Leave</DialogTitle>

        <DialogContent>Are you sure you want to delete this leave request?</DialogContent>

        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button color='error' variant='contained' onClick={handleDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
