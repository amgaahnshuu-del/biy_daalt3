import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ROLE, getRoleLabel, isCompanyManager, isCompanyRole } from '../utils/roles';

const statusOptions = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
const priorityOptions = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function ComplaintsPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [complaints, setComplaints] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [form, setForm] = useState({ subject: '', message: '', companyId: '', priority: 'MEDIUM' });
  const [replyDrafts, setReplyDrafts] = useState({});
  const [message, setMessage] = useState('');
  const [filters, setFilters] = useState({ q: '', status: '', priority: '' });
  const [agents, setAgents] = useState([]);

  const load = () => {
    const params = {
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
    };
    api.get('/complaints', { params }).then((res) => setComplaints(res.data));
  };

  useEffect(() => {
    load();
    if (user?.role === ROLE.USER || isCompanyRole(user?.role)) {
      api.get('/companies').then((res) => setCompanies(res.data));
    }
    if (user?.role === ROLE.ADMIN) {
      api.get('/users', { params: { role: ROLE.COMPANY_AGENT } }).then((res) => setAgents(res.data));
    }
  }, [user?.role]);

  const submit = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      await api.post('/complaints', {
        subject: form.subject,
        message: form.message,
        companyId: form.companyId || undefined,
        priority: form.priority || undefined,
      });
      setForm({ subject: '', message: '', companyId: '', priority: 'MEDIUM' });
      load();
      setMessage(t('complaintSubmitted'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Submission failed.');
    }
  };

  const updateStatus = async (id, status) => {
    setMessage('');
    try {
      await api.patch(`/complaints/${id}`, { status });
      load();
      setMessage(t('complaintUpdated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Update failed.');
    }
  };

  const isStaff = user?.role === ROLE.ADMIN || isCompanyManager(user?.role);
  const canManage = user?.role === ROLE.ADMIN || isCompanyManager(user?.role);

  const sendReply = async (complaintId) => {
    const text = replyDrafts[complaintId];
    if (!text || !text.trim()) return;
    setMessage('');
    try {
      await api.post(`/complaints/${complaintId}/replies`, { message: text.trim() });
      setReplyDrafts({ ...replyDrafts, [complaintId]: '' });
      load();
      setMessage(t('replySent'));
    } catch (err) {
      setMessage(err?.response?.data?.message || t('replyFailed'));
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('support')}</p>
          <h2 className="page-title">{t('complaints')}</h2>
          <p className="page-subtitle">{t('complaintsSubtitle')}</p>
        </div>
      </div>

      <div className="card section">
        <div className="grid form-grid">
          <input
            placeholder={t('search')}
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">{t('status')}</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">{t('priority')}</option>
            {priorityOptions.map((priority) => (
              <option key={priority} value={priority}>{priority}</option>
            ))}
          </select>
          <button className="btn-primary" type="button" onClick={load}>{t('search')}</button>
        </div>
      </div>

      {message && <div className="notice">{message}</div>}

      {!isStaff && (
        <div className="card section">
          <h3>{t('submitComplaint')}</h3>
          <form className="form-stack" onSubmit={submit}>
            <input
              placeholder={t('subject')}
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              required
            />
            <textarea
              placeholder={t('describeIssue')}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              rows={4}
              required
            />
            <select value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })}>
              <option value="">{t('relatedCompanyOptional')}</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </select>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {priorityOptions.map((priority) => (
                <option key={priority} value={priority}>{t('priority')}: {priority}</option>
              ))}
            </select>
            <button className="btn-primary" type="submit">{t('sendComplaint')}</button>
          </form>
        </div>
      )}

      <div className="card section">
        <div className="list">
          {complaints.map((complaint) => (
            <div key={complaint.id} className="list-row">
              <div>
                <p className="row-title">{complaint.subject}</p>
                <p className="row-subtitle">
                  {complaint.createdBy?.name} · {complaint.company?.name || t('general')}
                </p>
                <p className="muted">{complaint.message}</p>
                <div className="pill-row">
                  <span className="pill">{t('priority')}: {complaint.priority}</span>
                  {complaint.slaDueAt && (
                    <span className="pill">{t('slaDueAt')}: {new Date(complaint.slaDueAt).toLocaleString()}</span>
                  )}
                  {complaint.assignedAgent && (
                    <span className="pill">{t('agents')}: {complaint.assignedAgent.name}</span>
                  )}
                </div>

                {complaint.replies?.length > 0 && (
                  <div className="reply-list">
                    <p className="reply-title">{t('replies')}</p>
                    {complaint.replies.map((reply) => (
                      <div key={reply.id} className="reply-item">
                        <div>
                          <p className="row-title">{reply.author?.name} · {getRoleLabel(reply.author?.role, t)}</p>
                          <p className="muted">{reply.message}</p>
                        </div>
                        <span className="reply-time">
                          {new Date(reply.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {(() => {
                  const canReply = user?.role === ROLE.ADMIN
                    || (isCompanyManager(user?.role)
                      && complaint.company?.id
                      && complaint.company.id === user?.company?.id);
                  if (!canReply) return null;
                  return (
                    <div className="reply-form">
                      <textarea
                        rows={2}
                        placeholder={t('replyPlaceholder')}
                        value={replyDrafts[complaint.id] || ''}
                        onChange={(e) => setReplyDrafts({ ...replyDrafts, [complaint.id]: e.target.value })}
                      />
                      <button className="btn-secondary" type="button" onClick={() => sendReply(complaint.id)}>
                        {t('sendReply')}
                      </button>
                    </div>
                  );
                })()}

                {canManage && (
                  <div className="internal-note">
                    <label>
                      {t('internalNote')}
                      <textarea
                        rows={2}
                        value={complaint.internalNote || ''}
                        onChange={(e) => {
                          const next = complaints.map((item) => (
                            item.id === complaint.id ? { ...item, internalNote: e.target.value } : item
                          ));
                          setComplaints(next);
                        }}
                        onBlur={(e) => api.patch(`/complaints/${complaint.id}`, { internalNote: e.target.value }).then(load)}
                      />
                    </label>
                    <div className="grid form-grid">
                      <label>
                        {t('priority')}
                        <select
                          value={complaint.priority}
                          onChange={(e) => api.patch(`/complaints/${complaint.id}`, { priority: e.target.value }).then(load)}
                        >
                          {priorityOptions.map((priority) => (
                            <option key={priority} value={priority}>{priority}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('slaDueAt')}
                        <input
                          type="datetime-local"
                          value={complaint.slaDueAt ? new Date(complaint.slaDueAt).toISOString().slice(0, 16) : ''}
                          onChange={(e) => api.patch(`/complaints/${complaint.id}`, { slaDueAt: e.target.value }).then(load)}
                        />
                      </label>
                      {user?.role === ROLE.ADMIN && (
                        <label>
                          {t('agents')}
                          <select
                            value={complaint.assignedAgentId || ''}
                            onChange={(e) => api.patch(`/complaints/${complaint.id}`, { assignedAgentId: e.target.value }).then(load)}
                          >
                            <option value="">{t('agents')}</option>
                            {agents.map((agent) => (
                              <option key={agent.id} value={agent.id}>{agent.name}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      {user?.role === ROLE.COMPANY_AGENT && !complaint.assignedAgentId && (
                        <button
                          className="btn-secondary"
                          type="button"
                          onClick={() => api.patch(`/complaints/${complaint.id}`, { assignedAgentId: user.id }).then(load)}
                        >
                          {t('assignToMe')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="row-meta">
                {isStaff ? (
                  <select value={complaint.status} onChange={(e) => updateStatus(complaint.id, e.target.value)}>
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                ) : (
                  <span className="pill">{complaint.status}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
