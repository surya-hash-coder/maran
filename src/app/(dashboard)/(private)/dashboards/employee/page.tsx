// 'use client';

// import { useState, useEffect } from 'react';
// import {
//     Box,
//     Button,
//     TextField,
//     Paper,
//     Table,
//     TableBody,
//     TableCell,
//     TableContainer,
//     TableHead,
//     TableRow,
//     TablePagination,
//     IconButton,
//     Chip,
//     Dialog,
//     DialogTitle,
//     DialogContent,
//     DialogActions,
//     Switch,
//     FormControlLabel,
//     Alert,
//     Snackbar,
//     InputAdornment,
//     Menu,
//     MenuItem,
//     Typography,
//     Card,
//     CardContent,
//     Tooltip
// } from '@mui/material';
// import { Grid } from '@mui/material';
// import { useForm } from 'react-hook-form';
// import { toast } from 'react-toastify';
// import axios from 'axios';
// import {
//     Plus,
//     Pencil,
//     Trash2,
//     Search,
//     MoreVertical,
//     Ban,
//     CheckCircle2,
//     RefreshCw,
//     Download,
//     Upload,
//     Users,
//     UserCheck,
//     UserX,
//     ShieldCheck
// } from 'lucide-react';

// interface Employee {
//     id: number;
//     name: string;
//     phone: string;
//     isActive: boolean;
//     status: boolean;
//     createdAt: string;
//     updatedAt: string;
//     _count?: {
//         attendances: number;
//     };
// }

// interface EmployeeFormData {
//     name: string;
//     phone: string;
//     password: string;
//     isActive: boolean;
//     status: boolean;
// }

// export default function EmployeeMasterPage() {
//     // State
//     const [employees, setEmployees] = useState<Employee[]>([]);
//     const [loading, setLoading] = useState(false);
//     const [page, setPage] = useState(0);
//     const [rowsPerPage, setRowsPerPage] = useState(10);
//     const [total, setTotal] = useState(0);
//     const [search, setSearch] = useState('');
//     const [filterActive, setFilterActive] = useState<string>('all');
//     const [filterStatus, setFilterStatus] = useState<string>('all');

//     // Dialog states
//     const [openDialog, setOpenDialog] = useState(false);
//     const [dialogMode, setDialogMode] = useState<'add' | 'edit'>('add');
//     const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
//     const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
//     const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);

//     // Menu state
//     const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
//     const [selectedForMenu, setSelectedForMenu] = useState<Employee | null>(null);

//     // Snackbar
//     const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' });

//     // Form
//     const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<EmployeeFormData>();

//     // Fetch employees
//     const fetchEmployees = async () => {
//         setLoading(true);
//         try {
//             const params: any = {
//                 page: page + 1,
//                 limit: rowsPerPage
//             };

//             if (search) params.search = search;
//             if (filterActive !== 'all') params.isActive = filterActive === 'active';
//             if (filterStatus !== 'all') params.status = filterStatus === 'enabled';

//             const response = await axios.get('/api/employee', { params });

//             if (response.data.success) {
//                 setEmployees(response.data.data);
//                 setTotal(response.data.total);
//             }
//         } catch (error) {
//             console.error('Error fetching employees:', error);
//             toast.error('Failed to fetch employees');
//         } finally {
//             setLoading(false);
//         }
//     };

//     useEffect(() => {
//         fetchEmployees();
//     }, [page, rowsPerPage, search, filterActive, filterStatus]);

//     // Handle form submit
//     const onSubmit = async (data: EmployeeFormData) => {
//         try {
//             if (dialogMode === 'add') {
//                 const response = await axios.post('/api/employee', data);
//                 if (response.data.success) {
//                     toast.success('Employee created successfully');
//                     fetchEmployees();
//                     handleCloseDialog();
//                 }
//             } else {
//                 const response = await axios.put(`/api/employee/${selectedEmployee?.id}`, data);
//                 if (response.data.success) {
//                     toast.success('Employee updated successfully');
//                     fetchEmployees();
//                     handleCloseDialog();
//                 }
//             }
//         } catch (error: any) {
//             toast.error(error.response?.data?.error || 'Operation failed');
//         }
//     };

//     // Handle delete
//     const handleDelete = async () => {
//         if (!employeeToDelete) return;

//         try {
//             const response = await axios.delete(`/api/employee/${employeeToDelete.id}`);
//             if (response.data.success) {
//                 toast.success('Employee deleted successfully');
//                 fetchEmployees();
//                 setDeleteConfirmOpen(false);
//                 setEmployeeToDelete(null);
//             }
//         } catch (error: any) {
//             toast.error(error.response?.data?.error || 'Failed to delete employee');
//         }
//     };

//     // Toggle status
//     const handleToggleStatus = async (employee: Employee, field: 'isActive' | 'status') => {
//         try {
//             const newValue = field === 'isActive' ? !employee.isActive : !employee.status;
//             const response = await axios.patch(`/api/employee/${employee.id}`, {
//                 [field]: newValue
//             });

//             if (response.data.success) {
//                 toast.success(`${field === 'isActive' ? 'Active status' : 'Account status'} updated`);
//                 fetchEmployees();
//             }
//         } catch (error: any) {
//             toast.error(error.response?.data?.error || 'Failed to update status');
//         }
//     };

//     // Open edit dialog
//     const handleEdit = (employee: Employee) => {
//         setSelectedEmployee(employee);
//         setDialogMode('edit');
//         setValue('name', employee.name);
//         setValue('phone', employee.phone);
//         setValue('isActive', employee.isActive);
//         setValue('status', employee.status);
//         setOpenDialog(true);
//         handleCloseMenu();
//     };

//     // Open add dialog
//     const handleAdd = () => {
//         reset({
//             name: '',
//             phone: '',
//             password: '',
//             isActive: true,
//             status: true
//         });
//         setDialogMode('add');
//         setOpenDialog(true);
//     };

//     // Close dialog
//     const handleCloseDialog = () => {
//         setOpenDialog(false);
//         setSelectedEmployee(null);
//         reset();
//     };

//     // Handle menu
//     const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, employee: Employee) => {
//         setAnchorEl(event.currentTarget);
//         setSelectedForMenu(employee);
//     };

//     const handleCloseMenu = () => {
//         setAnchorEl(null);
//         setSelectedForMenu(null);
//     };

//     // Export to Excel/CSV
//     const handleExport = async () => {
//         try {
//             const response = await axios.get('/api/employee/export', {
//                 params: { search, isActive: filterActive, status: filterStatus },
//                 responseType: 'blob'
//             });

//             const url = window.URL.createObjectURL(new Blob([response.data]));
//             const link = document.createElement('a');
//             link.href = url;
//             link.setAttribute('download', `employees_${new Date().toISOString()}.csv`);
//             document.body.appendChild(link);
//             link.click();
//             link.remove();

//             toast.success('Export started');
//         } catch (error) {
//             toast.error('Failed to export');
//         }
//     };

//     return (
//         <Box sx={{ p: 3 }}>
//             {/* Header */}

//             <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
//                 <Typography variant="h4" component="h1">
//                     Employee Management
//                 </Typography>
//                 <Box>
//                     <Button
//                         variant="outlined"
//                         startIcon={<Download size={18} />}
//                         onClick={handleExport}
//                         sx={{ mr: 1 }}
//                     >
//                         Export
//                     </Button>
//                     <Button
//                         variant="contained"
//                         startIcon={<Plus size={18} />}
//                         onClick={handleAdd}
//                     >
//                         Add Employee
//                     </Button>
//                 </Box>
//             </Box>

//             {/* Stats Cards */}
//             <Grid container spacing={3} sx={{ mb: 3 }}>
//                 <Grid size={{ xs: 12, sm: 6, md: 3 }}>
//                     <Card>
//                         <CardContent>
//                             <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
//                                 <Users size={20} color="#666" />
//                                 <Typography color="textSecondary" sx={{ ml: 1 }}>
//                                     Total Employees
//                                 </Typography>
//                             </Box>
//                             <Typography variant="h4">{total}</Typography>
//                         </CardContent>
//                     </Card>
//                 </Grid>
//                 <Grid size={{ xs: 12, sm: 6, md: 3 }}>
//                     <Card>
//                         <CardContent>
//                             <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
//                                 <UserCheck size={20} color="#4caf50" />
//                                 <Typography color="textSecondary" sx={{ ml: 1 }}>
//                                     Active
//                                 </Typography>
//                             </Box>
//                             <Typography variant="h4" color="success.main">
//                                 {employees.filter(e => e.isActive).length}
//                             </Typography>
//                         </CardContent>
//                     </Card>
//                 </Grid>
//                 <Grid size={{ xs: 12, sm: 6, md: 3 }}>
//                     <Card>
//                         <CardContent>
//                             <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
//                                 <UserX size={20} color="#f44336" />
//                                 <Typography color="textSecondary" sx={{ ml: 1 }}>
//                                     Inactive
//                                 </Typography>
//                             </Box>
//                             <Typography variant="h4" color="error.main">
//                                 {employees.filter(e => !e.isActive).length}
//                             </Typography>
//                         </CardContent>
//                     </Card>
//                 </Grid>
//                 <Grid size={{ xs: 12, sm: 6, md: 3 }}>
//                     <Card>
//                         <CardContent>
//                             <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
//                                 <ShieldCheck size={20} color="#2196f3" />
//                                 <Typography color="textSecondary" sx={{ ml: 1 }}>
//                                     Enabled Accounts
//                                 </Typography>
//                             </Box>
//                             <Typography variant="h4" color="info.main">
//                                 {employees.filter(e => e.status).length}
//                             </Typography>
//                         </CardContent>
//                     </Card>
//                 </Grid>
//             </Grid>

//             {/* Filters */}
//             <Paper sx={{ p: 2, mb: 2 }}>
//                 <Grid container spacing={2} alignItems="center">
//                     <Grid size={{ xs: 12, md: 4 }}>
//                         <TextField
//                             fullWidth
//                             size="small"
//                             placeholder="Search by name or phone..."
//                             value={search}
//                             onChange={(e) => setSearch(e.target.value)}
//                             slotProps={{
//                                 input: {
//                                     startAdornment: (
//                                         <InputAdornment position="start">
//                                             <Search size={18} />
//                                         </InputAdornment>
//                                     ),
//                                 }
//                             }}
//                         />
//                     </Grid>
//                     <Grid size={{ xs: 6, md: 2 }}>
//                         <TextField
//                             select
//                             fullWidth
//                             size="small"
//                             label="Active Status"
//                             value={filterActive}
//                             onChange={(e) => setFilterActive(e.target.value)}
//                             SelectProps={{ native: true }}
//                         >
//                             <option value="all">All</option>
//                             <option value="active">Active</option>
//                             <option value="inactive">Inactive</option>
//                         </TextField>
//                     </Grid>
//                     <Grid size={{ xs: 6, md: 2 }}>
//                         <TextField
//                             select
//                             fullWidth
//                             size="small"
//                             label="Account Status"
//                             value={filterStatus}
//                             onChange={(e) => setFilterStatus(e.target.value)}
//                             SelectProps={{ native: true }}
//                         >
//                             <option value="all">All</option>
//                             <option value="enabled">Enabled</option>
//                             <option value="disabled">Disabled</option>
//                         </TextField>
//                     </Grid>
//                     <Grid size={{ xs: 12, md: 4 }}>
//                         <Button
//                             variant="outlined"
//                             startIcon={<RefreshCw size={18} />}
//                             onClick={fetchEmployees}
//                             sx={{ mr: 1 }}
//                         >
//                             Refresh
//                         </Button>
//                     </Grid>
//                 </Grid>
//             </Paper>

//             {/* Employee Table */}
//             <TableContainer component={Paper}>
//                 <Table>
//                     <TableHead>
//                         <TableRow>
//                             <TableCell>ID</TableCell>
//                             <TableCell>Name</TableCell>
//                             <TableCell>Phone</TableCell>
//                             <TableCell>Active Status</TableCell>
//                             <TableCell>Account Status</TableCell>
//                             <TableCell>Attendances</TableCell>
//                             <TableCell>Created At</TableCell>
//                             <TableCell align="center">Actions</TableCell>
//                         </TableRow>
//                     </TableHead>
//                     <TableBody>
//                         {loading ? (
//                             <TableRow>
//                                 <TableCell colSpan={8} align="center">Loading...</TableCell>
//                             </TableRow>
//                         ) : employees.length === 0 ? (
//                             <TableRow>
//                                 <TableCell colSpan={8} align="center">No employees found</TableCell>
//                             </TableRow>
//                         ) : (
//                             employees.map((employee) => (
//                                 <TableRow key={employee.id}>
//                                     <TableCell>{employee.id}</TableCell>
//                                     <TableCell>{employee.name}</TableCell>
//                                     <TableCell>{employee.phone}</TableCell>
//                                     <TableCell>
//                                         <Chip
//                                             label={employee.isActive ? 'Active' : 'Inactive'}
//                                             color={employee.isActive ? 'success' : 'error'}
//                                             size="small"
//                                             onClick={() => handleToggleStatus(employee, 'isActive')}
//                                             icon={employee.isActive ? <CheckCircle2 size={16} /> : <Ban size={16} />}
//                                         />
//                                     </TableCell>
//                                     <TableCell>
//                                         <Chip
//                                             label={employee.status ? 'Enabled' : 'Disabled'}
//                                             color={employee.status ? 'success' : 'default'}
//                                             size="small"
//                                             onClick={() => handleToggleStatus(employee, 'status')}
//                                         />
//                                     </TableCell>
//                                     <TableCell>{employee._count?.attendances || 0}</TableCell>
//                                     <TableCell>{new Date(employee.createdAt).toLocaleDateString()}</TableCell>
//                                     <TableCell align="center">
//                                         <IconButton
//                                             size="small"
//                                             onClick={(e) => handleMenuOpen(e, employee)}
//                                         >
//                                             <MoreVertical size={18} />
//                                         </IconButton>
//                                     </TableCell>
//                                 </TableRow>
//                             ))
//                         )}
//                     </TableBody>
//                 </Table>

//                 <TablePagination
//                     rowsPerPageOptions={[5, 10, 25]}
//                     component="div"
//                     count={total}
//                     rowsPerPage={rowsPerPage}
//                     page={page}
//                     onPageChange={(_, newPage) => setPage(newPage)}
//                     onRowsPerPageChange={(e) => {
//                         setRowsPerPage(parseInt(e.target.value, 10));
//                         setPage(0);
//                     }}
//                 />
//             </TableContainer>

//             {/* Action Menu */}
//             <Menu
//                 anchorEl={anchorEl}
//                 open={Boolean(anchorEl)}
//                 onClose={handleCloseMenu}
//             >
//                 <MenuItem onClick={() => selectedForMenu && handleEdit(selectedForMenu)}>
//                     <Pencil size={16} style={{ marginRight: 8 }} /> Edit
//                 </MenuItem>
//                 <MenuItem
//                     onClick={() => {
//                         setEmployeeToDelete(selectedForMenu);
//                         setDeleteConfirmOpen(true);
//                         handleCloseMenu();
//                     }}
//                     sx={{ color: 'error.main' }}
//                 >
//                     <Trash2 size={16} style={{ marginRight: 8 }} /> Delete
//                 </MenuItem>
//             </Menu>

//             {/* Add/Edit Dialog */}
//             <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
//                 <DialogTitle>
//                     {dialogMode === 'add' ? 'Add New Employee' : 'Edit Employee'}
//                 </DialogTitle>
//                 <form onSubmit={handleSubmit(onSubmit)}>
//                     <DialogContent>
//                         <TextField
//                             fullWidth
//                             label="Name"
//                             {...register('name', { required: 'Name is required' })}
//                             error={!!errors.name}
//                             helperText={errors.name?.message}
//                             margin="normal"
//                         />
//                         <TextField
//                             fullWidth
//                             label="Phone"
//                             {...register('phone', {
//                                 required: 'Phone is required',
//                                 pattern: {
//                                     value: /^[0-9]{10,15}$/,
//                                     message: 'Invalid phone number'
//                                 }
//                             })}
//                             error={!!errors.phone}
//                             helperText={errors.phone?.message}
//                             margin="normal"
//                         />
//                         <TextField
//                             fullWidth
//                             label="Password"
//                             type="password"
//                             {...register('password', {
//                                 required: dialogMode === 'add' ? 'Password is required' : false,
//                                 minLength: {
//                                     value: 6,
//                                     message: 'Password must be at least 6 characters'
//                                 }
//                             })}
//                             error={!!errors.password}
//                             helperText={errors.password?.message || (dialogMode === 'edit' && 'Leave blank to keep current password')}
//                             margin="normal"
//                         />
//                         <FormControlLabel
//                             control={
//                                 <Switch
//                                     {...register('isActive')}
//                                     defaultChecked={true}
//                                 />
//                             }
//                             label="Active"
//                             sx={{ mt: 2, display: 'block' }}
//                         />
//                         <FormControlLabel
//                             control={
//                                 <Switch
//                                     {...register('status')}
//                                     defaultChecked={true}
//                                 />
//                             }
//                             label="Account Enabled"
//                             sx={{ display: 'block' }}
//                         />
//                     </DialogContent>
//                     <DialogActions>
//                         <Button onClick={handleCloseDialog}>Cancel</Button>
//                         <Button type="submit" variant="contained">
//                             {dialogMode === 'add' ? 'Create' : 'Update'}
//                         </Button>
//                     </DialogActions>
//                 </form>
//             </Dialog>

//             {/* Delete Confirmation Dialog */}
//             <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
//                 <DialogTitle>Confirm Delete</DialogTitle>
//                 <DialogContent>
//                     Are you sure you want to delete {employeeToDelete?.name}?
//                     This action cannot be undone.
//                 </DialogContent>
//                 <DialogActions>
//                     <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
//                     <Button onClick={handleDelete} color="error" variant="contained">
//                         Delete
//                     </Button>
//                 </DialogActions>
//             </Dialog>

//             {/* Snackbar for notifications */}
//             <Snackbar
//                 open={snackbar.open}
//                 autoHideDuration={6000}
//                 onClose={() => setSnackbar({ ...snackbar, open: false })}
//             >
//                 <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
//                     {snackbar.message}
//                 </Alert>
//             </Snackbar>
//         </Box>
//     );
// }

'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    Button,
    TextField,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TablePagination,
    IconButton,
    Chip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Switch,
    FormControlLabel,
    InputAdornment,
    Alert,
    Snackbar,
    Menu,
    MenuItem,
    Typography,
    Card,
    CardContent,
    Tooltip
} from '@mui/material'
import { Grid } from '@mui/material'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import axios from 'axios'
import {
    Plus,
    Pencil,
    Trash2,
    Eye,
    EyeOff,
    IndianRupee,
    Search,
    MoreVertical,
    Ban,
    CheckCircle2,
    RefreshCw,
    Download,
    Upload,
    Users,
    UserCheck,
    UserX,
    ShieldCheck
} from 'lucide-react'

interface Employee {
    id: number
    name: string
    phone: string
    type: number
    monthlySalary: number
    isActive: boolean
    status: boolean
    createdAt: string
    updatedAt: string
    _count?: {
        attendances: number
    }
}

interface EmployeeFormData {
    name: string
    phone: string
    password: string
    confirmPassword: string
    type: number
    monthlySalary: number
    isActive: boolean
    status: boolean
}

export default function EmployeeMasterPage() {
    // State
    const [employees, setEmployees] = useState<Employee[]>([])
    const [loading, setLoading] = useState(false)
    const [page, setPage] = useState(0)
    const [rowsPerPage, setRowsPerPage] = useState(10)
    const [total, setTotal] = useState(0)
    const [search, setSearch] = useState('')
    const [filterActive, setFilterActive] = useState<string>('all')
    const [filterStatus, setFilterStatus] = useState<string>('all')

    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)

    // Dialog states
    const [openDialog, setOpenDialog] = useState(false)
    const [dialogMode, setDialogMode] = useState<'add' | 'edit'>('add')
    const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
    const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null)

    // Menu state
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
    const [selectedForMenu, setSelectedForMenu] = useState<Employee | null>(null)

    // Snackbar
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' })

    // Form
    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors }
    } = useForm<EmployeeFormData>()

    const password = watch('password')
    const handleClickShowPassword = () => setShowPassword(!showPassword)
    const handleClickShowConfirmPassword = () => setShowConfirmPassword(!showConfirmPassword)

    // Fetch employees
    const fetchEmployees = async () => {
        setLoading(true)
        try {
            const params: any = {
                page: page + 1,
                limit: rowsPerPage
            }

            if (search) params.search = search
            if (filterActive !== 'all') params.isActive = filterActive === 'active'
            if (filterStatus !== 'all') params.status = filterStatus === 'enabled'

            const response = await axios.get('/api/employee', { params })

            if (response.data.success) {
                setEmployees(response.data.data)
                setTotal(response.data.total)
            }
        } catch (error) {
            console.error('Error fetching employees:', error)
            toast.error('Failed to fetch employees')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchEmployees()
    }, [page, rowsPerPage, search, filterActive, filterStatus])

    // Handle form submit
    const onSubmit = async (data: EmployeeFormData) => {
        try {
            if (dialogMode === 'add') {
                const response = await axios.post('/api/employee', data)
                if (response.data.success) {
                    toast.success('Employee created successfully')
                    fetchEmployees()
                    handleCloseDialog()
                }
            } else {
                const updateData: any = { ...data }
                if (!updateData.password || updateData.password === '') {
                    delete updateData.password
                    delete updateData.confirmPassword
                }

                const response = await axios.put(`/api/employee/${selectedEmployee?.id}`, data)
                if (response.data.success) {
                    toast.success('Employee updated successfully')
                    fetchEmployees()
                    handleCloseDialog()
                }
            }
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Operation failed')
        }
    }

    // Handle delete
    const handleDelete = async () => {
        if (!employeeToDelete) return

        try {
            const response = await axios.delete(`/api/employee/${employeeToDelete.id}`)
            if (response.data.success) {
                toast.success('Employee deleted successfully')
                fetchEmployees()
                setDeleteConfirmOpen(false)
                setEmployeeToDelete(null)
            }
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to delete employee')
        }
    }

    // Toggle status
    const handleToggleStatus = async (employee: Employee, field: 'isActive' | 'status') => {
        try {
            const newValue = field === 'isActive' ? !employee.isActive : !employee.status
            const response = await axios.patch(`/api/employee/${employee.id}`, {
                [field]: newValue
            })

            if (response.data.success) {
                toast.success(`${field === 'isActive' ? 'Active status' : 'Account status'} updated`)
                fetchEmployees()
            }
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to update status')
        }
    }

    // Open edit dialog
    const handleEdit = (employee: Employee) => {
        setSelectedEmployee(employee)
        setDialogMode('edit')
        setValue('name', employee.name)
        setValue('phone', employee.phone)
        setValue('type', employee.type)
        setValue('isActive', employee.isActive)
        setValue('status', employee.status)
        setValue('monthlySalary', employee.monthlySalary)
        setOpenDialog(true)
        handleCloseMenu()
    }

    // Open add dialog
    const handleAdd = () => {
        reset({
            name: '',
            phone: '',
            password: '',
            confirmPassword: '',
            type: 0,
            isActive: true,
            status: true,
            monthlySalary: 0
        })
        setDialogMode('add')
        setOpenDialog(true)
    }

    // Close dialog
    const handleCloseDialog = () => {
        setOpenDialog(false)
        setSelectedEmployee(null)
        reset()
    }

    // Handle menu
    const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, employee: Employee) => {
        setAnchorEl(event.currentTarget)
        setSelectedForMenu(employee)
    }

    const handleCloseMenu = () => {
        setAnchorEl(null)
        setSelectedForMenu(null)
    }

    // Export to Excel/CSV
    const handleExport = async () => {
        try {
            const response = await axios.get('/api/employee/export', {
                params: { search, isActive: filterActive, status: filterStatus },
                responseType: 'blob'
            })

            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', `employees_${new Date().toISOString()}.csv`)
            document.body.appendChild(link)
            link.click()
            link.remove()

            toast.success('Export started')
        } catch (error) {
            toast.error('Failed to export')
        }
    }
    return (
        <Box sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant='h4' component='h1'>
                    Employee Management
                </Typography>
                <Box>
                    <Button variant='outlined' startIcon={<Download size={18} />} onClick={handleExport} sx={{ mr: 1 }}>
                        Export
                    </Button>
                    <Button variant='contained' startIcon={<Plus size={18} />} onClick={handleAdd}>
                        Add Employee
                    </Button>
                </Box>
            </Box>

            {/* Stats Cards */}
            <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                <Users size={20} color='#666' />
                                <Typography color='textSecondary' sx={{ ml: 1 }}>
                                    Total Employees
                                </Typography>
                            </Box>
                            <Typography variant='h4'>{total}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                <UserCheck size={20} color='#4caf50' />
                                <Typography color='textSecondary' sx={{ ml: 1 }}>
                                    Active
                                </Typography>
                            </Box>
                            <Typography variant='h4' color='success.main'>
                                {employees.filter(e => e.isActive).length}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                <UserX size={20} color='#f44336' />
                                <Typography color='textSecondary' sx={{ ml: 1 }}>
                                    Inactive
                                </Typography>
                            </Box>
                            <Typography variant='h4' color='error.main'>
                                {employees.filter(e => !e.isActive).length}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <Card>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                <ShieldCheck size={20} color='#2196f3' />
                                <Typography color='textSecondary' sx={{ ml: 1 }}>
                                    Enabled Accounts
                                </Typography>
                            </Box>
                            <Typography variant='h4' color='info.main'>
                                {employees.filter(e => e.status).length}
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Filters */}
            <Paper sx={{ p: 4, mb: 4 }}>
                <Grid container spacing={6} alignItems='center'>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <TextField
                            fullWidth
                            size='small'
                            placeholder='Search by name or phone...'
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position='start'>
                                            <Search size={18} />
                                        </InputAdornment>
                                    )
                                }
                            }}
                        />
                    </Grid>
                    <Grid size={{ xs: 6, md: 2 }}>
                        <TextField
                            select
                            fullWidth
                            size='small'
                            label='Active Status'
                            value={filterActive}
                            onChange={e => setFilterActive(e.target.value)}
                            SelectProps={{ native: true }}
                        >
                            <option value='all'>All</option>
                            <option value='active'>Active</option>
                            <option value='inactive'>Inactive</option>
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 6, md: 2 }}>
                        <TextField
                            select
                            fullWidth
                            size='small'
                            label='Account Status'
                            value={filterStatus}
                            onChange={e => setFilterStatus(e.target.value)}
                            SelectProps={{ native: true }}
                        >
                            <option value='all'>All</option>
                            <option value='enabled'>Enabled</option>
                            <option value='disabled'>Disabled</option>
                        </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, md: 4 }}>
                        <Button variant='outlined' startIcon={<RefreshCw size={18} />} onClick={fetchEmployees} sx={{ mr: 1 }}>
                            Refresh
                        </Button>
                    </Grid>
                </Grid>
            </Paper>

            {/* Employee Table */}
            <TableContainer component={Paper}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Sl.No</TableCell>
                            <TableCell>Name</TableCell>
                            <TableCell>Phone</TableCell>
                            <TableCell>Employee Type</TableCell>
                            <TableCell>Active Status</TableCell>
                            <TableCell>Account Status</TableCell>
                            <TableCell>Attendances</TableCell>
                            <TableCell>Monthly Salary</TableCell>
                            <TableCell>Created At</TableCell>
                            <TableCell align='center'>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={8} align='center'>
                                    Loading...
                                </TableCell>
                            </TableRow>
                        ) : employees.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={8} align='center'>
                                    No employees found
                                </TableCell>
                            </TableRow>
                        ) : (
                            employees.map((employee, index) => (
                                <TableRow key={employee.id}>
                                    <TableCell>{index + 1}</TableCell>
                                    <TableCell>{employee.name}</TableCell>
                                    <TableCell>{employee.phone}</TableCell>
                                    <TableCell>
                                        <Chip
                                            label={employee.type === 0 ? 'Regular' : 'Shift'}
                                            color={employee.type === 0 ? 'primary' : 'warning'}
                                            size='small'
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={employee.isActive ? 'Active' : 'Inactive'}
                                            color={employee.isActive ? 'success' : 'error'}
                                            size='small'
                                            onClick={() => handleToggleStatus(employee, 'isActive')}
                                            icon={employee.isActive ? <CheckCircle2 size={16} /> : <Ban size={16} />}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={employee.status ? 'Enabled' : 'Disabled'}
                                            color={employee.status ? 'success' : 'default'}
                                            size='small'
                                            onClick={() => handleToggleStatus(employee, 'status')}
                                        />
                                    </TableCell>
                                    <TableCell>{employee._count?.attendances || 0}</TableCell>
                                    <TableCell>₹ {employee.monthlySalary}</TableCell>
                                    <TableCell>
                                        {new Date(employee.createdAt).toLocaleDateString('en-GB', {
                                            day: '2-digit',
                                            month: 'short',
                                            year: 'numeric'
                                        })}
                                    </TableCell>
                                    <TableCell align='center'>
                                        <IconButton size='small' onClick={e => handleMenuOpen(e, employee)}>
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
                <MenuItem onClick={() => selectedForMenu && handleEdit(selectedForMenu)}>
                    <Pencil size={16} style={{ marginRight: 8 }} /> Edit
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        setEmployeeToDelete(selectedForMenu)
                        setDeleteConfirmOpen(true)
                        handleCloseMenu()
                    }}
                    sx={{ color: 'error.main' }}
                >
                    <Trash2 size={16} style={{ marginRight: 8 }} /> Delete
                </MenuItem>
            </Menu>

            {/* Add/Edit Dialog */}
            <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth='sm' fullWidth>
                <DialogTitle>{dialogMode === 'add' ? 'Add New Employee' : 'Edit Employee'}</DialogTitle>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <DialogContent>
                        <TextField
                            fullWidth
                            label='Name'
                            {...register('name', { required: 'Name is required' })}
                            error={!!errors.name}
                            helperText={errors.name?.message}
                            margin='normal'
                        />
                        <TextField
                            fullWidth
                            label='Phone'
                            {...register('phone', {
                                required: 'Phone is required',
                                pattern: {
                                    value: /^[0-9]{10,15}$/,
                                    message: 'Invalid phone number'
                                }
                            })}
                            error={!!errors.phone}
                            helperText={errors.phone?.message}
                            margin='normal'
                        />
                        <TextField
                            fullWidth
                            label='Password'
                            type={showPassword ? 'text' : 'password'}
                            {...register('password', {
                                required: dialogMode === 'add' ? 'Password is required' : false,
                                minLength: {
                                    value: 6,
                                    message: 'Password must be at least 6 characters'
                                }
                            })}
                            error={!!errors.password}
                            helperText={errors.password?.message || (dialogMode === 'edit' && 'Leave blank to keep current password')}
                            margin='normal'
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position='end'>
                                        <IconButton onClick={handleClickShowPassword} edge='end'>
                                            {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
                                        </IconButton>
                                    </InputAdornment>
                                )
                            }}
                        />
                        <TextField
                            fullWidth
                            label='Confirm Password'
                            type={showConfirmPassword ? 'text' : 'password'}
                            {...register('confirmPassword', {
                                required: dialogMode === 'add' ? 'Confirm Password is required' : false,
                                validate: value => {
                                    if (dialogMode === 'edit' && (!password || password === '')) {
                                        return true
                                    }
                                    return value === password || 'Passwords do not match'
                                }
                            })}
                            error={!!errors.confirmPassword}
                            helperText={
                                errors.confirmPassword?.message || (dialogMode === 'edit' && 'Leave blank to keep current password')
                            }
                            margin='normal'
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position='end'>
                                        <IconButton onClick={handleClickShowConfirmPassword} edge='end'>
                                            {showConfirmPassword ? <Eye size={20} /> : <EyeOff size={20} />}
                                        </IconButton>
                                    </InputAdornment>
                                )
                            }}
                        />
                        <TextField
                            select
                            fullWidth
                            label='Employee Type'
                            margin='normal'
                            defaultValue={0}
                            {...register('type', {
                                valueAsNumber: true,
                                required: 'Employee type is required'
                            })}
                            error={!!errors.type}
                            helperText={errors.type?.message}
                            SelectProps={{
                                native: true
                            }}
                        >
                            <option value={0}>Regular</option>
                            <option value={1}>Shift</option>
                        </TextField>
                        <TextField
                            fullWidth
                            label='Monthly Salary'
                            margin='normal'
                            type='number'
                            {...register('monthlySalary', {
                                required: 'Salary is requied',
                                valueAsNumber: true,
                                min: {
                                    value: 0,
                                    message: 'Salary must be positive'
                                }
                            })}
                            error={!!errors.monthlySalary}
                            helperText={errors.monthlySalary?.message}
                            inputProps={{
                                inputMode: 'numeric',
                                pattern: '[0-9]*'
                            }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position='start'>
                                        <IndianRupee size={18} />
                                    </InputAdornment>
                                )
                            }}
                        />
                        <FormControlLabel
                            control={<Switch {...register('isActive')} defaultChecked={true} />}
                            label='Active'
                            sx={{ mt: 2, display: 'block' }}
                        />
                        <FormControlLabel
                            control={<Switch {...register('status')} defaultChecked={true} />}
                            label='Account Enabled'
                            sx={{ display: 'block' }}
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={handleCloseDialog}>Cancel</Button>
                        <Button type='submit' variant='contained'>
                            {dialogMode === 'add' ? 'Create' : 'Update'}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
                <DialogTitle>Confirm Delete</DialogTitle>
                <DialogContent>
                    Are you sure you want to delete {employeeToDelete?.name}? This action cannot be undone.
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
                    <Button onClick={handleDelete} color='error' variant='contained'>
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Snackbar for notifications */}
            <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={() => setSnackbar({ ...snackbar, open: false })}>
                <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    )
}
