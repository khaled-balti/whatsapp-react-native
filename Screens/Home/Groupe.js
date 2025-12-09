// screens/Groups.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Modal,
  Image,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import firebase from "../../Config";

const database = firebase.database();
const refAccounts = database.ref("Accounts");
const refGroups = database.ref("Groups");

export default function Groups({ route, navigation }) {
  const currentId = route?.params?.currentId || "";

  useEffect(() => {
    if (!currentId) {
      Alert.alert("Error", "User ID not found. Please log in again.");
      navigation.goBack();
    }
  }, [currentId, navigation]);

  const [groups, setGroups] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupName, setGroupName] = useState("");
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  // load all groups where current user is a member
  useEffect(() => {
    const listener = refGroups.on("value", (snap) => {
      const data = snap.val() || {};
      const list = Object.keys(data)
        .filter((gid) => data[gid].members && data[gid].members[currentId])
        .map((gid) => ({
          id: gid,
          ...data[gid],
        }));
      setGroups(list);

      // Update selectedGroup if it exists in the new data
      if (selectedGroup) {
        const updated = list.find((g) => g.id === selectedGroup.id);
        if (updated) {
          setSelectedGroup(updated);
        }
      }
    });

    return () => refGroups.off("value");
  }, [currentId, selectedGroup?.id]);

  // load all users for adding to groups
  useEffect(() => {
    const listener = refAccounts.on("value", (snap) => {
      const data = snap.val() || {};
      const list = Object.keys(data).map((uid) => ({
        id: uid,
        ...data[uid],
      }));
      setAllUsers(list);
    });

    return () => refAccounts.off("value");
  }, []);

  const openCreateGroup = () => {
    setGroupName("");
    setCreateModalVisible(true);
  };

  const createGroup = () => {
    const name = groupName.trim();
    if (!name) {
      Alert.alert("Error", "Group name is required");
      return;
    }

    setLoading(true);
    const newRef = refGroups.push();
    const groupId = newRef.key;

    newRef
      .set({
        id: groupId,
        name,
        ownerId: currentId,
        createdAt: Date.now(),
        members: {
          [currentId]: true,
        },
      })
      .then(() => {
        setCreateModalVisible(false);
        setGroupName("");
        Alert.alert("Success", "Group created successfully");
      })
      .catch((err) => {
        Alert.alert("Error", err.message);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const openGroupChat = (group) => {
    navigation.navigate("GroupChat", {
      currentId: currentId,
      groupId: group.id,
    });
  };

  const isMember = (group, userId) =>
    group && group.members && !!group.members[userId];

  const toggleMember = (userId) => {
    if (!selectedGroup) return;

    // Only owner can add/remove
    if (selectedGroup.ownerId !== currentId) {
      Alert.alert("Permission", "Only the group owner can manage members");
      return;
    }

    // Prevent removing yourself
    if (userId === currentId) {
      Alert.alert(
        "Cannot remove",
        "You cannot remove yourself from the group. Delete the group instead if you want to leave."
      );
      return;
    }

    setLoading(true);
    const groupRef = refGroups.child(selectedGroup.id).child("members");

    if (isMember(selectedGroup, userId)) {
      groupRef
        .child(userId)
        .remove()
        .then(() => {
          // Update local state
          setSelectedGroup((prev) => {
            const updatedMembers = { ...prev.members };
            delete updatedMembers[userId];
            return { ...prev, members: updatedMembers };
          });
        })
        .catch((err) => Alert.alert("Error", err.message))
        .finally(() => setLoading(false));
    } else {
      groupRef
        .child(userId)
        .set(true)
        .then(() => {
          // Update local state
          setSelectedGroup((prev) => ({
            ...prev,
            members: { ...(prev.members || {}), [userId]: true },
          }));
        })
        .catch((err) => Alert.alert("Error", err.message))
        .finally(() => setLoading(false));
    }
  };

  const deleteGroup = (group) => {
    if (!group) return;

    if (group.ownerId !== currentId) {
      Alert.alert("Permission", "Only the group owner can delete this group");
      return;
    }

    Alert.alert(
      "Delete group",
      `Are you sure you want to delete "${group.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            setLoading(true);
            refGroups
              .child(group.id)
              .remove()
              .then(() => {
                // If you store group messages separately, clear them too:
                // database.ref("GroupMessages").child(group.id).remove();
                if (selectedGroup && selectedGroup.id === group.id) {
                  setSelectedGroup(null);
                  setMembersModalVisible(false);
                }
                Alert.alert("Success", "Group deleted successfully");
              })
              .catch((err) => Alert.alert("Error", err.message))
              .finally(() => setLoading(false));
          },
        },
      ]
    );
  };

  const renderGroupItem = ({ item }) => {
    const isOwner = item.ownerId === currentId;
    const memberCount = item.members ? Object.keys(item.members).length : 0;

    return (
      <TouchableOpacity
        style={styles.groupItem}
        onPress={() => openGroupChat(item)}
        onLongPress={() => deleteGroup(item)}
      >
        <View style={styles.groupAvatar}>
          <Ionicons name="people" size={24} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.groupName}>{item.name}</Text>
          <Text style={styles.groupInfo}>
            {memberCount} member{memberCount === 1 ? "" : "s"}
            {isOwner ? " • You are owner" : ""}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#7f8c8d" />
      </TouchableOpacity>
    );
  };

  const renderUserItem = ({ item }) => {
    const member = isMember(selectedGroup, item.id);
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
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Groups</Text>
        <TouchableOpacity
          style={styles.createButton}
          onPress={openCreateGroup}
          disabled={loading}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.createButtonText}>New Group</Text>
        </TouchableOpacity>
      </View>

      {/* Groups list */}
      <FlatList
        data={groups}
        keyExtractor={(item) => item.id}
        renderItem={renderGroupItem}
        contentContainerStyle={
          groups.length === 0 ? styles.emptyContainer : null
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No groups yet. Tap "New Group" to create one.
          </Text>
        }
      />

      {/* Create group modal */}
      <Modal
        visible={createModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => !loading && setCreateModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Group</Text>
            <TextInput
              placeholder="Group name"
              placeholderTextColor="#95a5a6"
              style={styles.modalInput}
              value={groupName}
              onChangeText={setGroupName}
              editable={!loading}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalButton,
                  { backgroundColor: "#bdc3c7" },
                  loading && styles.disabledButton,
                ]}
                onPress={() => setCreateModalVisible(false)}
                disabled={loading}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalButton,
                  { backgroundColor: "#3498db" },
                  loading && styles.disabledButton,
                ]}
                onPress={createGroup}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalButtonText}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>


    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f6fa" },
  header: {
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#2c3e50",
  },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#3498db",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  createButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 4,
  },
  groupItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 12,
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  groupAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#AEC16F",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  groupName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2c3e50",
  },
  groupInfo: {
    fontSize: 12,
    color: "#7f8c8d",
    marginTop: 2,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  emptyText: {
    color: "#7f8c8d",
    fontSize: 14,
    textAlign: "center",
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
  modalInput: {
    borderWidth: 1,
    borderColor: "#dcdde1",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
    fontSize: 14,
    color: "#2c3e50",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 16,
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
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  deleteGroupButton: {
    padding: 6,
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
