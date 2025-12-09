// screens/GroupChat.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ImageBackground,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import firebase from '../../Config';

const database = firebase.database();
const refAccounts = database.ref("Accounts");
const refGroups = database.ref("Groups");

export default function GroupChat({ route, navigation }) {
  const currentId = route?.params?.currentId || "";
  const groupId = route?.params?.groupId || "";

  const refGroupMessages = database.ref("GroupMessages").child(groupId);
  const typingKey = currentId + "_istyping";
  const refTyping = database.ref("Groups").child(groupId).child(typingKey);

  const flatListRef = useRef(null);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [groupInfo, setGroupInfo] = useState(null);
  const [typingUsers, setTypingUsers] = useState([]);
  const [groupMembers, setGroupMembers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [membersModalVisible, setMembersModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentId || !groupId) {
      Alert.alert("Error", "Invalid group or user ID");
      navigation.goBack();
      return;
    }

    // Get group info
    refGroups.child(groupId).once('value').then(snapshot => {
      if (snapshot.exists()) {
        setGroupInfo(snapshot.val());
      }
    });

    // Get all users
    refAccounts.once('value').then(snap => {
      const data = snap.val() || {};
      const list = Object.keys(data).map(uid => ({
        id: uid,
        ...data[uid],
      }));
      setAllUsers(list);
    });

    // Get group members info
    refGroups.child(groupId).child('members').once('value').then(snapshot => {
      if (snapshot.exists()) {
        const memberIds = Object.keys(snapshot.val());
        refAccounts.once('value').then(snap => {
          const allAccounts = snap.val() || {};
          const members = memberIds
            .map(id => ({ id, ...allAccounts[id] }))
            .filter(m => m.Nom || m.Pseudo);
          setGroupMembers(members);
        });
      }
    });

    // Initialize my typing flag
    refTyping.set(false);

    // Messages listener
    const msgListener = refGroupMessages.on("value", snapshot => {
      const msgs = [];
      snapshot.forEach(item => {
        msgs.push({ ...item.val(), idmsg: item.key });
      });
      msgs.sort((a, b) => a.timestamp - b.timestamp);
      setMessages(msgs);

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    // Typing listener
    const typingListener = refGroups.child(groupId).on("value", snap => {
      const data = snap.val() || {};
      const typing = [];

      Object.keys(data).forEach(key => {
        if (key.endsWith('_istyping') && data[key] === true) {
          const userId = key.replace('_istyping', '');
          if (userId !== currentId) {
            const member = groupMembers.find(m => m.id === userId);
            if (member) typing.push(member.Nom || member.Pseudo || 'User');
          }
        }
      });

      setTypingUsers(typing);
    });

    return () => {
      refGroupMessages.off("value", msgListener);
      refGroups.child(groupId).off("value", typingListener);
      refTyping.set(false);
    };
  }, [currentId, groupId]);

  const sendMessage = () => {
    if (!input.trim()) return;

    const keyMsg = refGroupMessages.push().key;
    const me = groupMembers.find(m => m.id === currentId);

    refGroupMessages.child(keyMsg).set({
      idmsg: keyMsg,
      senderId: currentId,
      senderName: me?.Nom || me?.Pseudo || 'User',
      message: input,
      timestamp: Date.now(),
    });

    setInput("");
    refTyping.set(false);
  };

  const handleChange = (text) => {
    setInput(text);
    const isTyping = text.trim().length > 0;
    refTyping.set(isTyping);
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getTypingText = () => {
    if (typingUsers.length === 0) return '';
    if (typingUsers.length === 1) return `${typingUsers[0]} is typing...`;
    if (typingUsers.length === 2) return `${typingUsers[0]} and ${typingUsers[1]} are typing...`;
    return `${typingUsers.length} people are typing...`;
  };

  const getSenderAvatar = (senderId) => {
    const member = groupMembers.find(m => m.id === senderId);
    return member?.ImageURL || null;
  };

  const isMember = (userId) =>
    groupInfo && groupInfo.members && !!groupInfo.members[userId];

  const toggleMember = (userId) => {
    if (groupInfo.ownerId !== currentId) {
      Alert.alert("Permission", "Only the group owner can manage members");
      return;
    }

    if (userId === currentId) {
      Alert.alert(
        "Cannot remove",
        "You cannot remove yourself from the group. Delete the group instead if you want to leave."
      );
      return;
    }

    setLoading(true);
    const groupRef = refGroups.child(groupId).child("members");

    if (isMember(userId)) {
      groupRef
        .child(userId)
        .remove()
        .then(() => {
          refGroups.child(groupId).once('value').then(snap => {
            if (snap.exists()) {
              setGroupInfo(snap.val());
            }
          });
        })
        .catch((err) => Alert.alert("Error", err.message))
        .finally(() => setLoading(false));
    } else {
      groupRef
        .child(userId)
        .set(true)
        .then(() => {
          refGroups.child(groupId).once('value').then(snap => {
            if (snap.exists()) {
              setGroupInfo(snap.val());
            }
          });
        })
        .catch((err) => Alert.alert("Error", err.message))
        .finally(() => setLoading(false));
    }
  };

  const deleteGroup = () => {
    if (!groupInfo) return;

    if (groupInfo.ownerId !== currentId) {
      Alert.alert("Permission", "Only the group owner can delete this group");
      return;
    }

    Alert.alert(
      "Delete group",
      `Are you sure you want to delete "${groupInfo.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            setLoading(true);
            refGroups
              .child(groupId)
              .remove()
              .then(() => {
                Alert.alert("Success", "Group deleted successfully");
                navigation.goBack();
              })
              .catch((err) => Alert.alert("Error", err.message))
              .finally(() => setLoading(false));
          },
        },
      ]
    );
  };

  const renderUserItem = ({ item }) => {
    const member = isMember(item.id);
    const isSelf = item.id === currentId;

    return (
      <TouchableOpacity
        style={[styles.userItem, isSelf && styles.userItemDisabled]}
        onPress={() => !isSelf && toggleMember(item.id)}
        disabled={isSelf || loading}
      >
        <View style={styles.userAvatar}>
          {item.ImageURL ? (
            <Image
              source={{ uri: item.ImageURL }}
              style={{ width: 32, height: 32, borderRadius: 16 }}
            />
          ) : (
            <Ionicons name="person" size={20} color="#fff" />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.userName}>
            {item.Nom || item.Pseudo || "User"}
          </Text>
          {isSelf && <Text style={styles.userSubtitle}>(You)</Text>}
        </View>
        {loading ? (
          <ActivityIndicator size="small" color="#3498db" />
        ) : member ? (
          <View style={styles.memberBadge}>
            <Text style={styles.memberBadgeText}>Member</Text>
          </View>
        ) : (
          !isSelf && (
            <Ionicons name="add-circle-outline" size={22} color="#2ecc71" />
          )
        )}
      </TouchableOpacity>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ImageBackground
        source={require("../../assets/background2.png")}
        style={styles.container}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="chevron-back" size={28} color="#2c3e50" />
          </TouchableOpacity>

          <View style={styles.headerContent}>
            <View style={styles.groupAvatarContainer}>
              <View style={styles.groupAvatar}>
                <Ionicons name="people" size={24} color="#fff" />
              </View>
            </View>

            <View style={styles.headerTextContainer}>
              <Text style={styles.headerName}>
                {groupInfo?.name || 'Group'}
              </Text>
              <Text style={styles.memberCountText}>
                {groupMembers.length} members
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.headerActionButton}
            onPress={() => setMembersModalVisible(true)}
          >
            <Ionicons name="settings" size={24} color="#AEC16F" />
          </TouchableOpacity>
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          style={styles.messagesContainer}
          data={messages}
          keyExtractor={(item) => item.idmsg}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.messagesContent}
          renderItem={({ item, index }) => {
            const isMyMessage = item.senderId === currentId;
            const showTime =
              index === 0 ||
              (item.timestamp - messages[index - 1].timestamp > 300000);

            return (
              <View>
                {showTime && (
                  <View style={styles.timeStampContainer}>
                    <Text style={styles.timeStampText}>
                      {formatTime(item.timestamp)}
                    </Text>
                  </View>
                )}
                <View
                  style={[
                    styles.messageContainer,
                    isMyMessage
                      ? styles.myMessageContainer
                      : styles.otherMessageContainer,
                  ]}
                >
                  {!isMyMessage && (
                    <View style={styles.senderAvatarContainer}>
                      {getSenderAvatar(item.senderId) ? (
                        <Image
                          source={{ uri: getSenderAvatar(item.senderId) }}
                          style={styles.senderAvatar}
                        />
                      ) : (
                        <View
                          style={[
                            styles.senderAvatar,
                            { backgroundColor: '#95a5a6' },
                          ]}
                        >
                          <Ionicons name="person" size={12} color="#fff" />
                        </View>
                      )}
                    </View>
                  )}

                  {/* wrapper WITHOUT flex, bubble will size to content */}
                  <View>
                    {!isMyMessage && (
                      <Text style={styles.senderName}>
                        {item.senderName}
                      </Text>
                    )}
                    <View
                      style={[
                        styles.messageBubble,
                        isMyMessage ? styles.myMessage : styles.otherMessage,
                      ]}
                    >
                      <Text
                        style={[
                          styles.messageText,
                          isMyMessage
                            ? styles.myMessageText
                            : styles.otherMessageText,
                        ]}
                      >
                        {item.message}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          }}
        />

        {/* Typing Indicator */}
        {typingUsers.length > 0 && (
          <View style={styles.typingIndicatorContainer}>
            <Text style={styles.typingIndicatorText}>
              {getTypingText()}
            </Text>
          </View>
        )}

        {/* Input Container */}
        <View style={styles.inputWrapper}>
          <View style={styles.inputContainer}>
            <TouchableOpacity style={styles.attachButton}>
              <Ionicons name="add-circle" size={28} color="#AEC16F" />
            </TouchableOpacity>

            <TextInput
              placeholder="Type a message..."
              placeholderTextColor="#95a5a6"
              style={styles.input}
              value={input}
              onChangeText={handleChange}
              multiline
              maxLength={500}
              onFocus={() => refTyping.set(input.trim().length > 0)}
              onBlur={() => refTyping.set(false)}
            />

            <TouchableOpacity
              style={[
                styles.sendButton,
                input.trim().length === 0 && styles.sendButtonDisabled,
              ]}
              onPress={sendMessage}
              disabled={input.trim().length === 0}
            >
              <Ionicons name="send" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Manage members modal */}
        <Modal
          visible={membersModalVisible}
          animationType="slide"
          transparent
          onRequestClose={() => !loading && setMembersModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: "80%" }]}>
              <View style={styles.modalHeaderRow}>
                <Text style={styles.modalTitle}>
                  {groupInfo ? groupInfo.name : "Group"}
                </Text>
                {groupInfo && groupInfo.ownerId === currentId && (
                  <TouchableOpacity
                    onPress={() => {
                      setMembersModalVisible(false);
                      deleteGroup();
                    }}
                    disabled={loading}
                    style={styles.deleteGroupButton}
                  >
                    <Ionicons
                      name="trash"
                      size={20}
                      color={loading ? "#bdc3c7" : "#e74c3c"}
                    />
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.modalSubtitle}>
                Tap users to add or remove them from the group.
              </Text>

              <FlatList
                data={allUsers}
                keyExtractor={(item) => item.id}
                renderItem={renderUserItem}
                scrollEnabled={true}
              />

              <TouchableOpacity
                style={[
                  styles.modalButton,
                  { backgroundColor: "#2ecc71", marginTop: 10 },
                  loading && styles.disabledButton,
                ]}
                onPress={() => setMembersModalVisible(false)}
                disabled={loading}
              >
                <Text style={styles.modalButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ImageBackground>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f7e8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  groupAvatarContainer: {
    marginRight: 12,
  },
  groupAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#AEC16F',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  headerTextContainer: {
    flex: 1,
  },
  headerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c3e50',
  },
  memberCountText: {
    fontSize: 12,
    color: '#7f8c8d',
    marginTop: 2,
  },
  headerActionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f7e8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: 15,
    paddingTop: 20,
    paddingBottom: 10,
  },
  timeStampContainer: {
    alignItems: 'center',
    marginVertical: 10,
  },
  timeStampText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 8,
    maxWidth: '90%',
  },
  myMessageContainer: {
    alignSelf: 'flex-end',
    justifyContent: 'flex-end',
  },
  otherMessageContainer: {
    alignSelf: 'flex-start',
    justifyContent: 'flex-start',
  },
  senderAvatarContainer: {
    marginRight: 8,
  },
  senderAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  senderName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 2,
  },
  messageBubble: {
    padding: 12,
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  myMessage: {
    backgroundColor: '#AEC16F',
    borderBottomRightRadius: 4,
  },
  otherMessage: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  myMessageText: {
    color: '#fff',
  },
  otherMessageText: {
    color: '#2c3e50',
  },
  typingIndicatorContainer: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  typingIndicatorText: {
    fontSize: 12,
    color: '#AEC16F',
    fontStyle: 'italic',
  },
  inputWrapper: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 25,
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  attachButton: {
    padding: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#2c3e50',
    maxHeight: 100,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sendButton: {
    backgroundColor: '#AEC16F',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#AEC16F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2c3e50",
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#7f8c8d",
    marginBottom: 10,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  deleteGroupButton: {
    padding: 6,
  },
  modalButton: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginLeft: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
  },
  modalButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
  disabledButton: {
    opacity: 0.6,
  },
  userItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  userItemDisabled: {
    opacity: 0.7,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#95a5a6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  userName: {
    fontSize: 14,
    color: "#2c3e50",
  },
  userSubtitle: {
    fontSize: 11,
    color: "#7f8c8d",
  },
  memberBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "#2ecc71",
  },
  memberBadgeText: {
    fontSize: 11,
    color: "#fff",
    fontWeight: "600",
  },
});
