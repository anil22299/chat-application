import { useState } from "react";
import { useChatSocket } from "@/hooks/useChatSocket";
import { LoginView } from "@/components/chat/LoginView";
import { ChatLayout } from "@/components/chat/ChatLayout";
import { CreateConversationDialog } from "@/components/chat/CreateConversationDialog";
import { api } from "@/lib/api";

export default function App() {
  const [connected, setConnected] = useState(false);
  const [username, setUsername] = useState("");
  const [userId, setUserId] = useState("");
  const [inputText, setInputText] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  const {
    wsReady,
    error,
    setError,
    activeGroup,
    setActiveGroup,
    groupMessages,
    groupMembers,
    totalOnline,
    msgPerSec,
    sendMessage,
    messagesLoading,
    lastReadMessageIdByGroup,
  } = useChatSocket(username, userId, connected, setConnected);

  async function loadConversations(user_id) {
    try {
      const { data } = await api.listConversations(user_id);
      setConversations(data || []);
      if (!activeGroup && (data || []).length > 0) {
        setActiveGroup(data[0].conversation_id);
      }
    } catch (err) {
      // We reuse the main error banner for any conversation load failures
      setError(err.message || "Failed to load conversations");
    }
  }

  async function loadContacts(owner_user_id) {
    try {
      const { data } = await api.listContacts(owner_user_id);
      setContacts(data || []);
    } catch (err) {
      // Reuse global error banner, but do not block main flow
      setError(err.message || "Failed to load contacts");
    }
  }

  function handleConnect() {
    setError(null);
  }

  function handleSignOut() {
    setConnected(false);
    setUsername("");
    setUserId("");
    setInputText("");
    setConversations([]);
    setContacts([]);
    setError(null);
  }

  function handleOpenCreateConversation() {
    if (!userId) return;
    setShowCreateDialog(true);
    if (contacts.length === 0) {
      loadContacts(userId);
    }
  }

  async function handleCreateDirectConversation({ displayName, countryCode, phoneNumber }) {
    if (!userId) return;
    const { data } = await api.createContactWithConversation({
      owner_user_id: userId,
      country_code: countryCode,
      phone_number: phoneNumber,
      display_name: displayName,
    });
    if (data?.conversation) {
      setConversations((prev) => [data.conversation, ...(prev || [])]);
      setActiveGroup(data.conversation.conversation_id);
      // refresh contacts so this new contact shows up in the Group tab
      loadContacts(userId);
    }
  }

  async function handleCreateGroupConversation({ name, description, participantIds }) {
    if (!userId) return;
    const { data } = await api.createConversation({
      user_id: userId,
      type: "group",
      name,
      description,
      participant_user_ids: participantIds,
    });
    if (data) {
      setConversations((prev) => [data, ...(prev || [])]);
      setActiveGroup(data.conversation_id);
    }
  }

  async function handleLogin({ country_code, phone_number }) {
    setError(null);
    setAuthLoading(true);
    try {
      const { data } = await api.login({ country_code, phone_number });
      setUsername(data.display_name || `${data.country_code} ${data.phone_number}`);
      setUserId(data.user_id || "");
      setConnected(true);
      if (data.user_id) {
        loadConversations(data.user_id);
        loadContacts(data.user_id);
      }
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignUp({ country_code, phone_number, display_name, about }) {
    setError(null);
    setAuthLoading(true);
    try {
      const { data } = await api.signup({ country_code, phone_number, display_name, about });
      setUsername(data.display_name || `${data.country_code} ${data.phone_number}`);
      setUserId(data.user_id || "");
      setConnected(true);
      if (data.user_id) {
        loadConversations(data.user_id);
        loadContacts(data.user_id);
      }
    } catch (err) {
      setError(err.message || "Sign up failed");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (connected) {
        if (inputText.trim()) {
          sendMessage(inputText);
          setInputText("");
        }
      } else {
        handleConnect();
      }
    }
  }

  if (!connected) {
    return (
      <LoginView
        error={error}
        loading={authLoading}
        onConnect={handleConnect}
        onLogin={handleLogin}
        onSignUp={handleSignUp}
        onKeyDown={handleKeyDown}
      />
    );
  }

  return (
    <>
      <ChatLayout
        username={username}
        wsReady={wsReady}
        error={error}
        activeGroup={activeGroup}
        setActiveGroup={setActiveGroup}
        groupMessages={groupMessages}
        groupMembers={groupMembers}
        totalOnline={totalOnline}
        msgPerSec={msgPerSec}
        sendMessage={sendMessage}
        messagesLoading={messagesLoading}
        lastReadMessageId={activeGroup ? lastReadMessageIdByGroup[activeGroup] : null}
        inputText={inputText}
        setInputText={setInputText}
        onKeyDown={handleKeyDown}
        onSignOut={handleSignOut}
        conversations={conversations}
        onCreateConversation={handleOpenCreateConversation}
      />
      <CreateConversationDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onCreateDirect={handleCreateDirectConversation}
        onCreateGroup={handleCreateGroupConversation}
        contacts={contacts}
      />
    </>
  );
}
