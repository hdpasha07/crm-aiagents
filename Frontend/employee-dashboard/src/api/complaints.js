import axios from "axios";

const API = "http://localhost:8000";

export const fetchComplaints = async (filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  const res = await axios.get(`${API}/complaints?${params}`);
  return res.data;
};

export const fetchComplaintById = async (id) => {
  const res = await axios.get(`${API}/complaints/${id}`);
  return res.data;
};

export const updateComplaint = async (id, data) => {
  return axios.patch(`${API}/complaints/${id}`, data);
};

/**
 * Resolve a complaint and trigger the AI email drafting flow.
 * @param {string} id - Complaint UUID
 * @param {string} employeeNotes - Internal shorthand notes from the employee
 */
export const resolveComplaint = async (id, employeeNotes = "") => {
  return axios.put(`${API}/api/complaints/${id}/resolve`, {
    employee_notes: employeeNotes,
  });
};

export const deleteComplaint = async (id) => {
  return axios.delete(`${API}/complaints/${id}`);
};

export const fetchComplaintsByEmail = async (email) => {
  const res = await axios.get(`${API}/complaints/by-email/${email}`);
  return res.data;
};
