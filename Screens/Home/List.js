import React, { useState, useEffect } from 'react';
import { View, Text, ImageBackground, FlatList, TouchableOpacity, Image, StyleSheet, ActivityIndicator, TextInput } from 'react-native';
import firebase from '../../Config';
import { Ionicons } from '@expo/vector-icons';

const database = firebase.database();
const ref_all_account = database.ref("Accounts");
const ref_all_messages = database.ref("All_Discussions");

export default function List(props) {
  const currentid = props.route.params.currentId;
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [userStatuses, setUserStatuses] = useState({});

  useEffect(() => {
  const accounts = [];
  const listeners = [];

  const accountsListener = ref_all_account.on('value', snapshot => {
    if (!snapshot.exists()) {
      setData([]);
      setFilteredData([]);
      setLoading(false);
      return;
    }

    // Clear previous listeners when accounts list changes
    listeners.forEach(unsub => unsub && unsub());
    accounts.length = 0;

    snapshot.forEach(child => {
      if (child.key === currentid) return;

      const accountData = child.val();
      const account = {
        ...accountData,
        Id: child.key,
        ImageURL: accountData.ImageURL || null,
        lastMessage: '',
        lastMessageTime: null,
      };

      accounts.push(account);

      const discId =
        currentid < account.Id
          ? currentid + '_' + account.Id
          : account.Id + '_' + currentid;

      const msgRef = ref_all_messages
        .child(discId)
        .child('Messages')
        .orderByChild('timestamp')
        .limitToLast(1);

      const msgListener = msgRef.on('value', msgSnap => {
        let lastMessage = '';
        let lastMessageTime = null;

        msgSnap.forEach(msg => {
          const messageData = msg.val();
          if (messageData?.message) lastMessage = messageData.message;
          if (messageData?.timestamp) lastMessageTime = messageData.timestamp;
        });

        // Update this account in state
        setData(prev => {
          const updated = prev.map(a =>
            a.Id === account.Id
              ? { ...a, lastMessage, lastMessageTime }
              : a
          );
          // Sort by lastMessageTime (most recent first)
          updated.sort(
            (a, b) => (b.lastMessageTime || 0) - (a.lastMessageTime || 0)
          );
          setFilteredData(prevFiltered => {
            // Keep filtering consistent with searchQuery
            if (!searchQuery.trim()) return updated;
            return updated.filter(item =>
              (item.Nom?.toLowerCase().includes(searchQuery.toLowerCase())) ||
              (item.Pseudo?.toLowerCase().includes(searchQuery.toLowerCase()))
            );
          });
          return updated;
        });
      });

      listeners.push(() => msgRef.off('value', msgListener));
    });

    // Initial set (without messages yet)
    accounts.sort(
      (a, b) => (b.lastMessageTime || 0) - (a.lastMessageTime || 0)
    );
    setData(accounts);
    setFilteredData(accounts);
    setLoading(false);
  });

  return () => {
    ref_all_account.off('value', accountsListener);
    listeners.forEach(unsub => unsub && unsub());
  };
}, [currentid, searchQuery]);

useEffect(() => {
  const statusListener = ref_all_account.on('value', snapshot => {
    const statuses = {};
    snapshot.forEach(child => {
      const accountData = child.val();
      if (accountData.status) {
        statuses[child.key] = accountData.status;
      }
    });
    setUserStatuses(statuses);
  });

  return () => {
    ref_all_account.off('value', statusListener);
  };
}, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredData(data);
    } else {
      const filtered = data.filter(item =>
        (item.Nom?.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.Pseudo?.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      setFilteredData(filtered);
    }
  }, [searchQuery, data]);

  const getLastMessage = (snapshot) => {
    if (!snapshot || !snapshot.exists()) return "";
    let last = "";
    snapshot.forEach(msg => {
      const messageData = msg.val();
      if (messageData?.message) last = messageData.message;
    });
    return last;
  };

  const getLastMessageTime = (snapshot) => {
    if (!snapshot || !snapshot.exists()) return null;
    let lastTime = null;
    snapshot.forEach(msg => {
      const messageData = msg.val();
      if (messageData?.timestamp) lastTime = messageData.timestamp;
    });
    return lastTime;
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  const isUserOnline = (userId) => {
    const status = userStatuses[userId];
    return status && status.state === 'online';
  };

  if (loading) {
    return (
      <ImageBackground source={require('../../assets/background2.png')} style={styles.container}>
        <View style={styles.loadingContainer}>
          <View style={styles.loadingCircle}>
            <ActivityIndicator size="large" color="#AEC16F" />
          </View>
          <Text style={styles.loadingText}>Loading chats...</Text>
        </View>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground source={require('../../assets/background2.png')} style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
        <Text style={styles.headerSubtitle}>{data.length} conversations</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search conversations..."
          placeholderTextColor="#999"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#999" />
          </TouchableOpacity>
        )}
      </View>

      {filteredData.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyCircle}>
            <Ionicons name="chatbubbles-outline" size={64} color="#AEC16F" />
          </View>
          <Text style={styles.emptyTitle}>
            {searchQuery ? 'No results found' : 'No conversations yet'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery ? 'Try a different search' : 'Start chatting with someone!'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={(item) => item.Id}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const online = isUserOnline(item.Id);
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => props.navigation.navigate("Chat", { currentid, secondid: item.Id })}
                activeOpacity={0.7}
              >
                <View style={styles.avatarContainer}>
                  <Image
                    source={item.ImageURL ? { uri: item.ImageURL } : require('../../assets/profile.png')}
                    style={styles.avatar}
                  />
                  <View style={[
                    styles.onlineIndicator,
                    { backgroundColor: online ? '#27ae60' : '#95a5a6' }
                  ]} />
                </View>

                <View style={styles.contentContainer}>
                  <View style={styles.topRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.Nom || 'Unknown'}
                    </Text>
                    {item.lastMessageTime && (
                      <Text style={styles.time}>{formatTime(item.lastMessageTime)}</Text>
                    )}
                  </View>

                  <View style={styles.bottomRow}>
                    <Text style={styles.lastMessage} numberOfLines={1}>
                      {item.lastMessage || 'No messages yet'}
                    </Text>
                    {online && (
                      <View style={styles.onlineBadge}>
                        <Text style={styles.onlineBadgeText}>Online</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.actionsContainer}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      alert("Call " + (item.Numero || 'No number'));
                    }}
                  >
                    <Ionicons name="call" size={18} color="#AEC16F" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 50,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 15,
    height: 50,
    borderRadius: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#2c3e50',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 15,
    marginBottom: 12,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 15,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: '#f0f7e8',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#fff',
  },
  contentContainer: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    fontSize: 17,
    fontWeight: '700',
    color: '#2c3e50',
    flex: 1,
  },
  time: {
    fontSize: 12,
    color: '#95a5a6',
    marginLeft: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lastMessage: {
    fontSize: 14,
    color: '#7f8c8d',
    flex: 1,
    marginRight: 8,
  },
  onlineBadge: {
    backgroundColor: '#27ae60',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  onlineBadgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  actionsContainer: {
    marginLeft: 10,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f7e8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  loadingText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    shadowColor: "#AEC16F",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
});
