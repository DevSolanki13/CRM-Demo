import { CompaniesSkeleton } from './skeletons/CompaniesSkeleton.jsx';
import { useRecordsPage } from '../hooks/useRecordsPage.js';
import { useUrlRecordsPage } from '../hooks/useUrlRecordsPage.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';
import { RecordPagination } from './RecordPagination.jsx';
import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  Search, 
  Plus, 
  Globe, 
  MapPin, 
  Users, 
  Edit3, 
  Trash2, 
  X, 
  Briefcase,
  Clock,
  Sparkles
} from 'lucide-react';
import { formatCurrency, isMockCompany } from '../utils/crmHelpers.js';
import { UnifiedTimeline } from './UnifiedTimeline.jsx';
import { MergeCustomerDialog } from './MergeCustomerDialog.jsx';
import { AttachmentsPanel } from './AttachmentsPanel.jsx';
import { canEditCompany } from '../../shared/accessPolicy.js';

export const CompaniesView = ({
  revision = 0,
  branding,
  currentUser,
  onCreateCompany,
  onUpdateCompany,
  onDeleteCompany,
  onMergeCompanies,
  onCreateActivity
}) => {
  const [searchQuery, setSearchQuery] = useUrlParamState('q', '', { replace: true });
  const [selectedCompanyId, setSelectedCompanyId] = useUrlParamState('companyId', '', { clearPagination: false });
  const [companyDrawerTab, setCompanyDrawerTab] = useState('overview'); // 'overview' | 'timeline'

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [mergeTargetId, setMergeTargetId] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    industry: '',
    website: '',
    address: '',
    notes: ''
  });

  const page = useUrlRecordsPage('companies', { q: searchQuery }, revision);
  const showMockData = typeof window !== 'undefined' && localStorage.getItem('crm.showMockData') === 'true';
  const companies = useMemo(() => {
    return showMockData ? page.items : page.items.filter(comp => !isMockCompany(comp));
  }, [page.items, showMockData]);
  const selectedCompany = companies.find(company => company.id === selectedCompanyId) || null;
  const contactPage = useRecordsPage('contacts', { companyId: selectedCompany?.id }, revision, Boolean(selectedCompany));
  const dealPage = useRecordsPage('deals', { companyId: selectedCompany?.id }, revision, Boolean(selectedCompany));
  const contacts = contactPage.items;
  const deals = dealPage.items;
  const filteredCompanies = companies;

  const handleOpenAdd = () => {
    setEditingCompany(null);
    setFormData({ name: '', industry: 'Manufacturing', website: '', address: '', notes: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (comp) => {
    if (!canEditCompany(currentUser, comp)) return;
    setEditingCompany(comp);
    setFormData({ ...comp });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name) return;

    if (editingCompany) {
      await onUpdateCompany(editingCompany.id, formData);
    } else {
      await onCreateCompany(formData);
    }
    setIsModalOpen(false);
  };

  const linkedContacts = useMemo(() => {
    return selectedCompany ? contacts.filter(c => c.companyId === selectedCompany.id) : [];
  }, [selectedCompany, contacts]);

  const linkedDeals = useMemo(() => {
    return selectedCompany ? deals.filter(d => d.companyId === selectedCompany.id) : [];
  }, [selectedCompany, deals]);

  if (page.loading) return <CompaniesSkeleton detail={Boolean(selectedCompany)} />;

  return (
    <div className="p-3.5 sm:p-6 md:p-8 space-y-4 sm:space-y-6 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">
      <RecordPagination page={page} label="companies" />
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 rounded-xl shadow-sm">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
            <span>Companies & Corporate Accounts</span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1 font-medium">
            Directory of enterprise accounts and associated contact personas
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          aria-label="Add new company account"
          className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
        >
          <Plus className="w-4 h-4 text-white" aria-hidden="true" />
          <span>Add Company</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-[var(--surface)] border border-[var(--border)] p-4 rounded-xl shadow-sm">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search companies by name or industry"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search company name or industry..."
            className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>
      </div>

      {/* Companies Table & Detail Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {filteredCompanies.length === 0 ? (
          <div className={`${selectedCompany ? 'lg:col-span-2' : 'lg:col-span-3'} px-4 py-12 text-center text-[var(--ink-muted)] bg-transparent`}>
            <p className="font-semibold text-xs">No companies found matching your search.</p>
          </div>
        ) : (
        <div className={`${selectedCompany ? 'lg:col-span-2' : 'lg:col-span-3'} bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-sm`}>
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto no-scrollbar">
            <table className="w-full text-left text-xs text-[var(--ink)]">
              <thead className="sticky top-0 z-10 bg-[var(--canvas)] text-[var(--ink-muted)] uppercase font-mono font-bold text-[10px] tracking-wider border-b border-[var(--border)] shadow-xs">
                <tr>
                  <th scope="col" className="px-4 py-3.5">Company Name</th>
                  <th scope="col" className="px-4 py-3.5">Industry</th>
                  <th scope="col" className="px-4 py-3.5">Website & Address</th>
                  <th scope="col" className="px-4 py-3.5">Linked Contacts</th>
                  <th scope="col" className="px-4 py-3.5">Total Deal Value</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredCompanies.map(comp => {
                    const compContacts = contacts.filter(c => c.companyId === comp.id);
                    const compDeals = deals.filter(d => d.companyId === comp.id);
                    const totalVal = comp.dealValue || 0;

                    return (
                      <tr
                        key={comp.id}
                        onClick={() => setSelectedCompanyId(comp.id)}
                        className={`cursor-pointer transition-colors ${
                          selectedCompany?.id === comp.id ? 'bg-[var(--primary-subtle)] font-semibold border-l-2 border-[var(--primary)]' : 'hover:bg-[var(--canvas)]'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-display font-bold text-[var(--ink)] flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-[var(--primary)] text-white font-mono font-extrabold flex items-center justify-center text-xs shrink-0 shadow-2xs">
                              {comp.name.charAt(0)}
                            </div>
                            <span>{comp.name}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="bg-[var(--primary-subtle)] text-[var(--primary)] px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border border-[var(--primary-border)]">
                            {comp.industry}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-[11px] font-mono">
                          <div className="flex items-center gap-1 text-[var(--ink)] font-semibold">
                            <Globe className="w-3 h-3 text-[var(--primary)]" aria-hidden="true" />
                            <span>{comp.website || 'N/A'}</span>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-[var(--ink-muted)] mt-0.5">
                            <MapPin className="w-3 h-3 text-[var(--ink-muted)]" aria-hidden="true" />
                            <span>{comp.address || 'N/A'}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-mono font-bold text-[var(--ink)]">
                          <span className="bg-[var(--canvas)] px-2 py-0.5 rounded-md border border-[var(--border)]">
                            {comp.contactCount || 0} contacts
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-mono font-extrabold text-[var(--success)]">
                          {formatCurrency(totalVal)}
                        </td>

                        <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {['Admin', 'Coordinator', 'Manager'].includes(currentUser?.role) && companies.length > 1 && <button
                              onClick={() => setMergeTargetId(comp.id)} aria-label={`Merge ${comp.name} with another company`}
                              className="px-2 py-1 text-[11px] font-semibold text-[var(--primary)] hover:underline">Merge</button>}
                            {canEditCompany(currentUser, comp) && <><button
                              onClick={() => handleOpenEdit(comp)}
                              aria-label={`Edit ${comp.name}`}
                              className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded-lg transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              onClick={() => onDeleteCompany(comp.id)}
                              aria-label={`Delete ${comp.name}`}
                              className="p-1.5 text-[var(--danger)] hover:bg-[var(--danger-bg)] rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button></>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Selected Company Drawer Pane */}
        {selectedCompany && (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4 shadow-sm text-[var(--ink)]">
            <div className="flex items-start justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h3 className="font-display font-bold text-sm text-[var(--ink)]">{selectedCompany.name}</h3>
                <span className="bg-[var(--primary-subtle)] text-[var(--primary)] text-[10px] font-mono px-2 py-0.5 rounded-full border border-[var(--primary-border)] mt-1 inline-block">
                  {selectedCompany.industry}
                </span>
              </div>
              <button onClick={() => setSelectedCompanyId('')} aria-label="Close detail pane" className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Tab switch */}
            <div className="flex items-center gap-1 bg-[var(--canvas)] p-1 rounded-xl border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setCompanyDrawerTab('overview')}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-[transform,opacity] ${
                  companyDrawerTab === 'overview'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs border border-[var(--primary-border)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                Overview & Links
              </button>
              <button
                type="button"
                onClick={() => setCompanyDrawerTab('timeline')}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-[transform,opacity] flex items-center justify-center gap-1.5 ${
                  companyDrawerTab === 'timeline'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs border border-[var(--primary-border)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>360° Timeline</span>
              </button>
            </div>

            {companyDrawerTab === 'overview' ? (
              <div className="space-y-4">
                <div className="text-xs text-[var(--ink)] space-y-1 bg-[var(--canvas)] p-3.5 rounded-xl border border-[var(--border)]">
                  <div><span className="text-[var(--ink-muted)] font-semibold">Address:</span> {selectedCompany.address || 'Not specified'}</div>
                  <div><span className="text-[var(--ink-muted)] font-semibold font-mono">Website:</span> {selectedCompany.website || 'Not specified'}</div>
                  {selectedCompany.notes && <div><span className="text-[var(--ink-muted)] font-semibold">Notes:</span> {selectedCompany.notes}</div>}
                </div>

                {/* Linked Contacts */}
                <div className="space-y-2">
                  <h4 className="font-display text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                    <span>Contacts ({contactPage.total})</span>
                  </h4>
                  <div className="space-y-1.5">
                    <RecordPagination page={contactPage} label="linked contacts" />
                    {linkedContacts.length === 0 ? (
                      <p className="text-[11px] text-[var(--ink-muted)] italic">No contacts registered for this account.</p>
                    ) : (
                      linkedContacts.map(c => (
                        <div key={c.id} className="p-2.5 bg-[var(--canvas)] border border-[var(--border)] rounded-xl text-xs flex justify-between">
                          <div>
                            <div className="font-bold text-[var(--ink)]">{c.name}</div>
                            <div className="text-[10px] text-[var(--ink-muted)]">{c.jobTitle}</div>
                          </div>
                          <div className="text-[10px] text-[var(--primary)] font-mono">{c.email}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Linked Deals */}
                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                  <h4 className="font-display text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                    <span>Deals ({dealPage.total})</span>
                  </h4>
                  <div className="space-y-1.5 font-mono">
                    <RecordPagination page={dealPage} label="linked deals" />
                    {linkedDeals.length === 0 ? (
                      <p className="text-[11px] text-[var(--ink-muted)] italic font-sans">No deals linked to this account.</p>
                    ) : (
                      linkedDeals.map(d => (
                        <div key={d.id} className="p-2.5 bg-[var(--canvas)] border border-[var(--border)] rounded-xl text-xs flex justify-between items-center">
                          <div>
                            <div className="font-bold text-[var(--ink)] font-sans">{d.title}</div>
                            <div className="text-[10px] text-[var(--ink-muted)]">{d.stageName}</div>
                          </div>
                          <div className="font-bold text-[var(--success)]">{formatCurrency(d.value)}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <UnifiedTimeline
                  entityType="Company"
                  entityId={selectedCompany.id}
                  entityTitle={selectedCompany.name}
                  currentUser={currentUser}
                  onActivityCreated={onCreateActivity}
                />
              </div>
            )}

            <div className="border-t border-[var(--border)] pt-4">
              <AttachmentsPanel key={selectedCompany.id} recordType="Company" recordId={selectedCompany.id} />
            </div>

          </div>
        )}

      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                {editingCompany ? 'Edit Company' : 'Add Company'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Close modal" className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. AeroTech Solutions"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Industry</label>
                  <input
                    type="text"
                    value={formData.industry}
                    onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                    placeholder="e.g. Aerospace & Tech"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Website</label>
                  <input
                    type="text"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://company.example.com"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="100 Innovation Way, Austin TX"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                />
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[var(--primary-700)] hover:bg-[var(--primary-800)] text-white rounded-full font-bold shadow-2xs"
                >
                  Save Company
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {mergeTargetId && <MergeCustomerDialog kind="Company" records={companies} initialTargetId={mergeTargetId}
        onClose={() => setMergeTargetId(null)} onMerge={async (targetId, sourceId) => {
          await onMergeCompanies(targetId, sourceId);
          setSelectedCompanyId('');
        }} />}
    </div>
  );
};
