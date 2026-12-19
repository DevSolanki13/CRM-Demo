import { ContactsSkeleton } from './skeletons/ContactsSkeleton.jsx';
import { RecordSelect } from './RecordSelect.jsx';
import { useRecordsPage } from '../hooks/useRecordsPage.js';
import { useUrlRecordsPage } from '../hooks/useUrlRecordsPage.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';
import { RecordPagination } from './RecordPagination.jsx';
import React, { useState, useMemo } from 'react';
import { 
  Contact as ContactIcon, 
  Search, 
  Plus, 
  Building2, 
  Mail, 
  Phone, 
  Edit3, 
  Trash2, 
  X, 
  MessageSquare, 
  PhoneCall, 
  Briefcase,
  Clock,
  Sparkles
} from 'lucide-react';
import { formatDate, getLocalDateInputValueAfterDays, formatCurrency, isMockContact } from '../utils/crmHelpers.js';
import { AddActivityModal } from './AddActivityModal.jsx';
import { UnifiedTimeline } from './UnifiedTimeline.jsx';
import { MergeCustomerDialog } from './MergeCustomerDialog.jsx';
import { AttachmentsPanel } from './AttachmentsPanel.jsx';

export const ContactsView = ({
  revision = 0,
  branding,
  companies = [],
  users = [],
  stages = [],
  deals: contextualDeals = [],

  activities = [],
  currentUser,
  onCreateContact,
  onUpdateContact,
  onDeleteContact,
  onMergeContacts,
  onCreateNote,
  onCreateActivity,
  onCreateTask,
  onTransitionDealStage
}) => {
  const [searchQuery, setSearchQuery] = useUrlParamState('q', '', { replace: true });
  const [selectedCompanyId, setSelectedCompanyId] = useUrlParamState('company', 'All');
  
  // Drawer / Detail state
  const [selectedContactId, setSelectedContactId] = useUrlParamState('contact', '', { clearPagination: false });
  const [newNoteText, setNewNoteText] = useState('');
  const [contactDrawerTab, setContactDrawerTab] = useState('overview'); // 'overview' | 'timeline'
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [mergeTargetId, setMergeTargetId] = useState(null);
  const [activityModalContact, setActivityModalContact] = useState(null);

  const handleSubmitActivityFromModal = async (payload) => {
    const { activityData, outcomeData, targetEntity } = payload;

    if (onCreateActivity) {
      await onCreateActivity(activityData);
    }

    const contactDeal = deals.find(d => d.contactId === targetEntity.id);

    if (outcomeData.shouldAdvanceStage && outcomeData.targetStageObj && contactDeal && onTransitionDealStage) {
      await onTransitionDealStage(contactDeal.id, {
        targetStageId: outcomeData.targetStageObj.id,
        user: currentUser,
        answers: outcomeData.criteriaAnswers || {},
        note: activityData.description || outcomeData.summaryNote || '',
      });
    }

    if (onCreateTask && outcomeData.assignedOwnerId) {
      const activityTime = new Date(activityData.timestamp).toTimeString().slice(0, 8);
      await onCreateTask({
        title: `[Follow-up] ${activityData.type}: ${targetEntity.name}`,
        dueDate: `${outcomeData.dueDate || getLocalDateInputValueAfterDays(1)}T${activityTime}`,
        type: activityData.type === 'Meeting' ? 'Meeting' : 'Call',
        linkedType: 'Contact',
        linkedId: targetEntity.id,
        linkedTitle: targetEntity.name,
        ownerId: outcomeData.assignedOwnerId,
        ownerName: outcomeData.assignedOwnerName,
        status: 'pending',
        note: outcomeData.summaryNote
      });
    }

    setActivityModalContact(null);
  };

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    jobTitle: '',
    companyId: companies[0]?.id || '',
    ownerId: currentUser?.id || ''
  });

  const page = useUrlRecordsPage('contacts', { q: searchQuery, companyId: selectedCompanyId === 'All' ? undefined : selectedCompanyId }, revision);
  const showMockData = typeof window !== 'undefined' && localStorage.getItem('crm.showMockData') === 'true';
  const contacts = useMemo(() => {
    return showMockData ? page.items : page.items.filter(contact => !isMockContact(contact));
  }, [page.items, showMockData]);
  const filteredContacts = contacts;
  const selectedContact = contacts.find(contact => contact.id === selectedContactId) || null;
  const dealPage = useRecordsPage('deals', { contactId: selectedContact?.id }, revision, Boolean(selectedContact));
  const notePage = useRecordsPage('notes', { linkedType: 'Contact', linkedId: selectedContact?.id, sort: 'recent' }, revision, Boolean(selectedContact));
  const deals = [...dealPage.items, ...contacts.map(contact => contact.primaryDeal).filter(Boolean), ...contextualDeals];
  const notes = notePage.items;

  const handleOpenAdd = () => {
    setEditingContact(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      jobTitle: '',
      companyId: companies[0]?.id || '',
      ownerId: currentUser?.id || ''
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cnt) => {
    setEditingContact(cnt);
    setFormData({ ...cnt });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name) return;

    if (editingContact) {
      await onUpdateContact(editingContact.id, formData);
    } else {
      await onCreateContact(formData);
    }
    setIsModalOpen(false);
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNoteText.trim() || !selectedContact) return;

    await onCreateNote({
      text: newNoteText,
      linkedType: 'Contact',
      linkedId: selectedContact.id,
      authorId: currentUser?.id,
      authorName: currentUser?.name
    });

    setNewNoteText('');
  };

  const contactDeals = useMemo(() => {
    return selectedContact ? dealPage.items : [];
  }, [selectedContact, deals]);

  const contactNotes = useMemo(() => {
    return selectedContact ? notes.filter(n => n.linkedType === 'Contact' && n.linkedId === selectedContact.id) : [];
  }, [selectedContact, notes]);

  if (page.loading) return <ContactsSkeleton detail={Boolean(selectedContact)} />;

  return (
    <div className="p-3.5 sm:p-6 md:p-8 space-y-4 sm:space-y-6 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">
      <RecordPagination page={page} label="contacts" />
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 rounded-xl shadow-sm">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] flex items-center gap-2">
            <ContactIcon className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
            <span>Contacts & Client Directory</span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1 font-medium">
            Linked company contacts with detailed timeline history and note log
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          aria-label="Add new contact"
          className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
        >
          <Plus className="w-4 h-4 text-white" aria-hidden="true" />
          <span>Add Contact</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-[var(--surface)] border border-[var(--border)] p-4 rounded-xl flex flex-col md:flex-row items-stretch md:items-center gap-3 shadow-sm">
        <div className="w-full sm:w-64 relative shrink-0">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search contacts by name, email, or company"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, company..."
            className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--ink-muted)] font-semibold">Filter Company:</span>
          <select
            aria-label="Filter contacts by company"
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
          >
            <option value="All">All Companies</option>
            {companies.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Contacts Table & Drawer Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Table Column with Sticky Header */}
        {filteredContacts.length === 0 ? (
          <div className={`${selectedContact ? 'lg:col-span-2' : 'lg:col-span-3'} px-4 py-12 text-center text-[var(--ink-muted)] bg-transparent`}>
            <p className="font-semibold text-xs">No contacts found matching your search.</p>
          </div>
        ) : (
        <div className={`${selectedContact ? 'lg:col-span-2' : 'lg:col-span-3'} bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-sm`}>
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto no-scrollbar">
            <table className="w-full text-left text-xs text-[var(--ink)]">
              <thead className="sticky top-0 z-10 bg-[var(--canvas)] text-[var(--ink-muted)] uppercase font-mono font-bold text-[10px] tracking-wider border-b border-[var(--border)] shadow-xs">
                <tr>
                  <th scope="col" className="px-4 py-3.5">Contact Name</th>
                  <th scope="col" className="px-4 py-3.5">Job Title & Company</th>
                  <th scope="col" className="px-4 py-3.5">Contact Info</th>
                  <th scope="col" className="px-4 py-3.5">Owner</th>
                  <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredContacts.map(cnt => (
                    <tr 
                      key={cnt.id} 
                      onClick={() => setSelectedContactId(cnt.id)}
                      className={`cursor-pointer transition-colors ${
                        selectedContact?.id === cnt.id ? 'bg-[var(--primary-subtle)] font-semibold border-l-2 border-[var(--primary)]' : 'hover:bg-[var(--canvas)]'
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-display font-bold text-[var(--ink)] flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[var(--primary)] text-white font-mono font-extrabold flex items-center justify-center text-xs shrink-0 shadow-2xs">
                            {cnt.name.charAt(0)}
                          </div>
                          <span>{cnt.name}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[var(--ink)]">{cnt.jobTitle || 'Representative'}</div>
                        <div className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-[var(--ink-muted)]" aria-hidden="true" />
                          <span>{cnt.companyName || 'Unlinked'}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-mono">
                        <div className="text-[11px] text-[var(--ink)] flex items-center gap-1">
                          <Mail className="w-3 h-3 text-[var(--primary)]" aria-hidden="true" />
                          <span>{cnt.email}</span>
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-[var(--ink-muted)]" aria-hidden="true" />
                          <span>{cnt.phone}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-[var(--ink)] font-semibold">
                        <span className="bg-[var(--canvas)] px-2 py-0.5 rounded-md border border-[var(--border)]">
                          {cnt.ownerName || 'Unassigned'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {['Admin', 'Coordinator', 'Manager'].includes(currentUser?.role) && contacts.length > 1 && <button
                            onClick={() => setMergeTargetId(cnt.id)} aria-label={`Merge ${cnt.name} with another contact`}
                            className="px-2 py-1 text-[11px] font-semibold text-[var(--primary)] hover:underline">Merge</button>}
                          <button
                            onClick={() => handleOpenEdit(cnt)}
                            aria-label={`Edit ${cnt.name}`}
                            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded-lg transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            onClick={() => onDeleteContact(cnt.id)}
                            aria-label={`Delete ${cnt.name}`}
                            className="p-1.5 text-[var(--danger)] hover:bg-[var(--danger-bg)] rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Selected Contact Detail Drawer Pane */}
        {selectedContact && (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4 shadow-sm text-[var(--ink)]">
            <div className="flex items-start justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h3 className="font-display font-bold text-sm text-[var(--ink)]">{selectedContact.name}</h3>
                <p className="text-xs text-[var(--ink-muted)] font-medium">{selectedContact.jobTitle} &bull; {selectedContact.companyName}</p>
              </div>
              <button 
                onClick={() => setSelectedContactId('')}
                aria-label="Close detail pane"
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Tab switch */}
            <div className="flex items-center gap-1 bg-[var(--canvas)] p-1 rounded-xl border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setContactDrawerTab('overview')}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-[transform,opacity] ${
                  contactDrawerTab === 'overview'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs border border-[var(--primary-border)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                Overview & Deals
              </button>
              <button
                type="button"
                onClick={() => setContactDrawerTab('timeline')}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-[transform,opacity] flex items-center justify-center gap-1.5 ${
                  contactDrawerTab === 'timeline'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs border border-[var(--primary-border)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>360° Timeline</span>
              </button>
            </div>

            {contactDrawerTab === 'overview' ? (
              <div className="space-y-4">
                {/* Quick Action Controls */}
                <div>
                  <button
                    onClick={() => setActivityModalContact(selectedContact)}
                    className="w-full p-2.5 bg-[var(--primary-subtle)] hover:bg-[var(--primary-border)] border border-[var(--primary-border)] rounded-xl text-xs text-[var(--primary)] font-bold flex items-center justify-center gap-2 transition-colors shadow-2xs"
                  >
                    <PhoneCall className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                    <span>Log Activity & Stage Qualification</span>
                  </button>
                </div>

                {/* Linked Deals */}
                <div className="space-y-2">
                  <h4 className="font-display text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                    <span>Linked Opportunities ({dealPage.total})</span>
                  </h4>
                  <RecordPagination page={dealPage} label="linked opportunities" />
                  {contactDeals.length === 0 ? (
                    <p className="text-[11px] text-[var(--ink-muted)] italic">No deals linked to this contact.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {contactDeals.map(d => (
                        <div key={d.id} className="p-2.5 bg-[var(--canvas)] border border-[var(--border)] rounded-xl text-xs flex justify-between items-center font-mono">
                          <div>
                            <div className="font-bold text-[var(--ink)] font-sans">{d.title}</div>
                            <div className="text-[10px] text-[var(--ink-muted)]">{d.stageName}</div>
                          </div>
                          <div className="font-bold text-[var(--success)]">{formatCurrency(d.value)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notes Section */}
                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                  <h4 className="font-display text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                    <span>Notes ({notePage.total})</span>
                  </h4>

                  <form onSubmit={handleAddNote} className="space-y-2">
                    <textarea
                      rows={2}
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Add note for this client..."
                      className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)] resize-none"
                    />
                    <button
                      type="submit"
                      className="w-full py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold text-xs rounded-full shadow-2xs transition-colors"
                    >
                      Save Note
                    </button>
                  </form>

                  <div className="space-y-2 max-h-40 overflow-y-auto pt-1 no-scrollbar">
                    {contactNotes.map(n => (
                      <div key={n.id} className="p-2.5 bg-[var(--canvas)] border border-[var(--border)] rounded-xl text-xs space-y-1">
                        <p className="text-[var(--ink)]">{n.text}</p>
                        <div className="text-[10px] text-[var(--ink-muted)] flex justify-between font-mono">
                          <span>{n.authorName}</span>
                          <span>{formatDate(n.timestamp)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <UnifiedTimeline
                  entityType="Contact"
                  entityId={selectedContact.id}
                  entityTitle={selectedContact.name}
                  currentUser={currentUser}
                  onActivityCreated={onCreateActivity}
                />
              </div>
            )}

            <div className="border-t border-[var(--border)] pt-4">
              <AttachmentsPanel key={selectedContact.id} recordType="Contact" recordId={selectedContact.id} />
            </div>

          </div>
        )}

      </div>

      {/* Add / Edit Contact Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                {editingContact ? 'Edit Contact' : 'Create Contact'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Close modal" className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. David Miller"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Phone</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Job Title</label>
                  <input
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    placeholder="VP Procurement"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Company</label>
                  <RecordSelect resource="companies" value={formData.companyId} selectedLabel={formData.companyName}
                    onChange={(id, record) => setFormData(previous => ({ ...previous, companyId: id, companyName: record?.name || '' }))} />
                </div>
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
                  className="px-5 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-full font-bold shadow-2xs"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Activity Modal */}
      <AddActivityModal
        isOpen={Boolean(activityModalContact)}
        onClose={() => setActivityModalContact(null)}
        targetEntity={activityModalContact}
        entityType="Contact"
        stages={stages}
        users={users}
        currentUser={currentUser}
        onSubmitActivity={handleSubmitActivityFromModal}
      />

      {mergeTargetId && <MergeCustomerDialog kind="Contact" records={contacts} initialTargetId={mergeTargetId}
        onClose={() => setMergeTargetId(null)} onMerge={async (targetId, sourceId) => {
          await onMergeContacts(targetId, sourceId);
          setSelectedContactId('');
        }} />}

    </div>
  );
};
