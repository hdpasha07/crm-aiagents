import React, { useState, useEffect } from 'react';
import { X, Save, Trash2, Mail, FileText, Calendar, Hash, AlertTriangle, CheckCircle, ClipboardEdit } from 'lucide-react';
import { resolveComplaint } from '../api/complaints';

const ComplaintModal = ({ complaint, onClose, onUpdate, onDelete }) => {
    const [status, setStatus] = useState(complaint?.status || 'pending');
    const [priority, setPriority] = useState(complaint?.priority || 'low');
    const [loading, setLoading] = useState(false);

    // Resolution notes state
    const [employeeNotes, setEmployeeNotes] = useState('');
    const [resolveLoading, setResolveLoading] = useState(false);
    const [resolveSuccess, setResolveSuccess] = useState(false);
    const [resolveError, setResolveError] = useState(null);

    useEffect(() => {
        if (complaint) {
            setStatus(complaint.status);
            setPriority(complaint.priority);
            // Reset resolution panel state whenever a new complaint is opened
            setEmployeeNotes('');
            setResolveSuccess(false);
            setResolveError(null);
        }
    }, [complaint]);

    if (!complaint) return null;

    const isAlreadyResolved = complaint.status?.toLowerCase() === 'resolved';

    const handleSave = async () => {
        setLoading(true);
        try {
            await onUpdate(complaint.id, { status, priority });
            onClose();
        } catch (error) {
            console.error("Failed to update complaint", error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (window.confirm("Are you sure you want to delete this complaint?")) {
            setLoading(true);
            try {
                await onDelete(complaint.id);
                onClose();
            } catch (error) {
                console.error("Failed to delete complaint", error);
            } finally {
                setLoading(false);
            }
        }
    };

    /**
     * Calls PUT /api/complaints/{id}/resolve with the employee's notes.
     * The backend will update the DB status to 'resolved' and fire the
     * AI email drafting + MCP send flow in the background.
     */
    const handleResolveWithNotes = async () => {
        if (!employeeNotes.trim()) {
            setResolveError("Please enter resolution notes before submitting.");
            return;
        }
        setResolveLoading(true);
        setResolveError(null);
        try {
            await resolveComplaint(complaint.id, employeeNotes.trim());
            setResolveSuccess(true);
            // Bubble update to parent so the row disappears from pending list
            await onUpdate(complaint.id, { status: 'resolved' });
            // Close modal after a short success pause
            setTimeout(onClose, 1500);
        } catch (err) {
            console.error("Failed to resolve complaint:", err);
            setResolveError("Failed to submit resolution. Please try again.");
        } finally {
            setResolveLoading(false);
        }
    };

    const getPriorityColor = (p) => {
        const priorityColors = {
            high: 'bg-red-50 text-red-700 border-red-200',
            medium: 'bg-amber-50 text-amber-700 border-amber-200',
            low: 'bg-blue-50 text-blue-700 border-blue-200'
        };
        return priorityColors[p?.toLowerCase()] || priorityColors.low;
    };

    const getStatusColor = (s) => {
        const statusColors = {
            pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
            resolved: 'bg-green-50 text-green-700 border-green-200',
            escalated: 'bg-purple-50 text-purple-700 border-purple-200'
        };
        return statusColors[s?.toLowerCase()] || 'bg-gray-50 text-gray-700 border-gray-200';
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            Complaint Details
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(complaint.status)}`}>
                                {complaint.status}
                            </span>
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">ID: {complaint.id}</p>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-6 overflow-y-auto flex-1">

                    {/* Customer Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                            <div className="flex items-center gap-2 text-sm font-medium text-gray-500 mb-1">
                                <Mail className="w-4 h-4" /> Email Address
                            </div>
                            <div className="text-gray-900 font-medium truncate" title={complaint.email}>{complaint.email}</div>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
                            <div className="flex items-center gap-2 text-sm font-medium text-gray-500 mb-1">
                                <Hash className="w-4 h-4" /> Order ID
                            </div>
                            <div className="text-gray-900 font-medium">{complaint.order_id}</div>
                        </div>
                    </div>

                    {/* Complaint Text */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
                            <FileText className="w-4 h-4" /> Complaint Description
                        </div>
                        <div className="p-4 bg-white border border-gray-200 rounded-xl text-gray-700 leading-relaxed min-h-[100px]">
                            {complaint.complaint_text}
                        </div>
                    </div>

                    {/* Metadata */}
                    <div className="flex items-center gap-2 text-sm text-gray-400">
                        <Calendar className="w-4 h-4" />
                        Created: {new Date(complaint.created_at || Date.now()).toLocaleString()}
                    </div>

                    {/* ── AI-Assisted Resolution Panel ── */}
                    {!isAlreadyResolved && (
                        <div className="pt-4 border-t border-gray-100 space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                                <ClipboardEdit className="w-4 h-4 text-green-600" />
                                Resolve with AI-Drafted Email
                            </div>
                            <p className="text-xs text-gray-500">
                                Enter your internal shorthand notes below. The AI will draft a polished
                                customer-facing email and send it in the background.
                            </p>
                            <textarea
                                value={employeeNotes}
                                onChange={(e) => setEmployeeNotes(e.target.value)}
                                placeholder="e.g. Refund approved, 3–5 business days, item was defective batch lot #A4."
                                rows={4}
                                className="w-full p-3 text-sm bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 transition-all resize-none text-gray-700 placeholder-gray-400"
                            />

                            {resolveError && (
                                <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                                    <AlertTriangle className="w-4 h-4 shrink-0" />
                                    {resolveError}
                                </div>
                            )}

                            {resolveSuccess ? (
                                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                                    <CheckCircle className="w-4 h-4 shrink-0" />
                                    Ticket resolved! AI email is being drafted and sent in the background.
                                </div>
                            ) : (
                                <button
                                    onClick={handleResolveWithNotes}
                                    disabled={resolveLoading}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-md shadow-green-200 transition-all font-medium text-sm disabled:opacity-60"
                                >
                                    <CheckCircle className="w-4 h-4" />
                                    {resolveLoading ? 'Submitting…' : 'Mark Resolved & Send AI Email'}
                                </button>
                            )}
                        </div>
                    )}

                    {/* Standard Status / Priority Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-100">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Status</label>
                            <select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                            >
                                <option value="pending">Pending</option>
                                <option value="escalated">Escalated</option>
                                <option value="resolved">Resolved</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Priority</label>
                            <select
                                value={priority}
                                onChange={(e) => setPriority(e.target.value)}
                                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                            >
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
                    <button
                        onClick={handleDelete}
                        className="flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-xl transition-colors font-medium text-sm"
                    >
                        <Trash2 className="w-4 h-4" /> Delete
                    </button>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-xl transition-colors font-medium text-sm"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-200 transition-all font-medium text-sm disabled:opacity-70"
                        >
                            <Save className="w-4 h-4" />
                            {loading ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ComplaintModal;
