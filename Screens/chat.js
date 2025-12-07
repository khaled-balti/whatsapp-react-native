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
} from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import firebase from '../Config';

const database = firebase.database();
const ref_all_account = database.ref("Accounts");

export default function Chat(props) {
  const currentid = String(props.route.params.currentid);
  const secondid = String(props.route.params.secondid);

  const disc_id = currentid < secondid ? currentid + "_" + secondid : secondid + "_" + currentid;
  const ref_disc = firebase.database().ref("All_Discussions").child(disc_id);

  // typing keys
  const typing_key_second = secondid + "_istyping";
  const typing_key_current = currentid + "_istyping";

  const ref_secondistyping = ref_disc.child(typing_key_second);
  const ref_currentistyping = ref_disc.child(typing_key_current);

  const flatListRef = useRef(null);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [secondIsTyping, setSecondIsTyping] = useState(false);
  const [secondUserInfo, setSecondUserInfo] = useState(null);
  const [isOnline, setIsOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);

  useEffect(() => {
    // Get second user info
    ref_all_account.child(secondid).once('value').then(snapshot => {
      if (snapshot.exists()) {
        setSecondUserInfo(snapshot.val());
      }
    });

    // Listen to online status of the other user
    const statusRef = ref_all_account.child(secondid).child('status');
    const statusListener = statusRef.on('value', snapshot => {
      if (snapshot.exists()) {
        const status = snapshot.val();
        setIsOnline(status.state === 'online');
        if (status.last_changed) {
          setLastSeen(status.last_changed);
        }
      }
    });

    // initialize my typing flag
    ref_currentistyping.set(false);

    // Messages listener
    const msgRef = ref_disc.child("Messages");
    const msgListener = msgRef.on("value", snapshot => {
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

    // Typing listener (other user)
    const typingListener = ref_secondistyping.on("value", snap => {
      setSecondIsTyping(snap.val() === true);
    });

    return () => {
      msgRef.off("value", msgListener);
      ref_secondistyping.off("value", typingListener);
      statusRef.off("value", statusListener);
      ref_currentistyping.set(false);
    };
  }, []);

  const sendMessage = () => {
    if (!input.trim()) return;

    const ref_messages = ref_disc.child("Messages");
    const keymsg = ref_messages.push().key;

    ref_messages.child(keymsg).set({
      idmsg: keymsg,
      senderId: currentid,
      receiver: secondid,
      message: input,
      timestamp: Date.now(),
    });

    setInput("");
    ref_currentistyping.set(false);
  };

  // main typing logic
  const handleChange = (text) => {
    setInput(text);
    const isTyping = text.trim().length > 0;
    ref_currentistyping.set(isTyping);
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatLastSeen = (timestamp) => {
    if (!timestamp) return '';

    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    const date = new Date(timestamp);
    return date.toLocaleDateString();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <ImageBackground source={require("../assets/background2.png")} style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => props.navigation.goBack()}
          >
            <Ionicons name="chevron-back" size={28} color="#2c3e50" />
          </TouchableOpacity>

          <View style={styles.headerContent}>
            <View style={styles.avatarContainer}>
              {secondUserInfo?.ImageURL ? (
                <Image
                  source={{ uri: secondUserInfo.ImageURL }}
                  style={styles.headerAvatar}
                  defaultSource={require('../assets/profile.png')}
                  onError={(e) => {
                    console.log('Image load error:', e.nativeEvent.error);
                  }}
                />
              ) : (
                <Image
                  source={require('../assets/profile.png')}
                  style={styles.headerAvatar}
                />
              )}
              {/* Online Status Indicator */}
              <View style={[
                styles.onlineIndicator,
                { backgroundColor: isOnline ? '#27ae60' : '#95a5a6' }
              ]} />
            </View>

            <View style={styles.headerTextContainer}>
              <Text style={styles.headerName}>
                {secondUserInfo?.Nom || secondUserInfo?.Pseudo || 'User'}
              </Text>
              {secondIsTyping ? (
                <View style={styles.typingContainer}>
                  <View style={styles.typingDot} />
                  <View style={styles.typingDot} />
                  <View style={styles.typingDot} />
                  <Text style={styles.typingText}>typing...</Text>
                </View>
              ) : (
                <Text style={styles.statusText}>
                  {isOnline ? 'Online' : `Last seen ${formatLastSeen(lastSeen)}`}
                </Text>
              )}
            </View>
          </View>

          <TouchableOpacity style={styles.headerActionButton}>
            <Ionicons name="call" size={22} color="#AEC16F" />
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
            const isMyMessage = item.senderId === currentid;
            const showTime =
              index === 0 ||
              (item.timestamp - messages[index - 1].timestamp > 300000); // 5 minutes

            return (
              <View>
                {showTime && (
                  <View style={styles.timeStampContainer}>
                    <Text style={styles.timeStampText}>{formatTime(item.timestamp)}</Text>
                  </View>
                )}
                <View
                  style={[
                    styles.messageContainer,
                    isMyMessage ? styles.myMessageContainer : styles.otherMessageContainer,
                  ]}
                >
                  <View
                    style={[
                      styles.messageBubble,
                      isMyMessage ? styles.myMessage : styles.otherMessage,
                    ]}
                  >
                    <Text
                      style={[
                        styles.messageText,
                        isMyMessage ? styles.myMessageText : styles.otherMessageText,
                      ]}
                    >
                      {item.message}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }}
        />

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
              onFocus={() => ref_currentistyping.set(input.trim().length > 0)}
              onBlur={() => ref_currentistyping.set(false)}
            />

            <TouchableOpacity
              style={[styles.sendButton, input.trim().length === 0 && styles.sendButtonDisabled]}
              onPress={sendMessage}
              disabled={input.trim().length === 0}
            >
              <Ionicons name="send" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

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
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#AEC16F',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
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
  statusText: {
    fontSize: 12,
    color: '#7f8c8d',
    marginTop: 2,
  },
  typingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#AEC16F',
    marginRight: 3,
  },
  typingText: {
    fontSize: 12,
    color: '#AEC16F',
    marginLeft: 4,
    fontStyle: 'italic',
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
    marginBottom: 8,
    maxWidth: '80%',
  },
  myMessageContainer: {
    alignSelf: 'flex-end',
  },
  otherMessageContainer: {
    alignSelf: 'flex-start',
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
});
