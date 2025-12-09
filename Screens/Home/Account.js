import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, TextInput, View, TouchableOpacity, Image, ImageBackground, Alert, ScrollView } from 'react-native';
import { useState, useEffect } from 'react';
import React from 'react';
import * as FileSystem from "expo-file-system";
import { decode } from "base64-arraybuffer";
import firebase from '../../Config';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../Config';
import { Ionicons } from '@expo/vector-icons';

const database = firebase.database();
const ref_all_account = database.ref().child("Accounts");
const auth = firebase.auth();

export default function Account(props) {
  const currentId = props.route.params.currentId;
  const ref_account = ref_all_account.child(currentId);

  const [Nom, setNom] = useState("");
  const [Pseudo, setPseudo] = useState("Anonyme");
  const [Email, setEmail] = useState("");
  const [Numero, setNumero] = useState("");
  const [UserImage, setUserImage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    ref_account.once('value').then(snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setNom(data.Nom ?? "");
        setPseudo(data.Pseudo ?? "Anonyme");
        setEmail(data.Email ?? "");
        setNumero(data.Numero ?? "");
        setUserImage(data.ImageURL ?? null);
      }
    });
  }, []);

  const uploadImageToSupaBase=async (localURL)=> {
    const ext=localURL.split('.').pop().toLowerCase();
    const reponse =await fetch(localURL);
    const blob = await reponse.blob();
    const arrayBuffer=await new Response(blob).arrayBuffer();
    supabase.storage.from("ProfilsImagesG2").upload(currentId+"."+ext,arrayBuffer,{upsert:true});
    const {data}=supabase.storage.from("ProfilsImagesG2").getPublicUrl(currentId+"."+ext+"?t="+Date.now());
    return data.publicUrl;
  }

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permissionResult.granted) {
      Alert.alert('Permission required', 'Permission to access the media library is required.');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    console.log(result);

    if (!result.canceled) {
      const uri=result.assets[0].uri;
      const imageUrl=await uploadImageToSupaBase(uri);
      console.log(imageUrl);
      setUserImage(imageUrl);
      console.log(UserImage);
    }
  };

  const handleSave = async () => {
    if (!Nom.trim() || !Pseudo.trim()) {
      Alert.alert('Error', 'Name and Pseudo are required');
      return;
    }

    setIsLoading(true);
    let imageURL = UserImage;

    if (UserImage && UserImage.startsWith("file:")) {
      imageURL = await uploadImageToSupaBase(UserImage);
    }

    ref_account
      .set({
        Id: currentId,
        Nom,
        Pseudo,
        Email,
        Numero,
        ImageURL: imageURL ?? null
      })
      .then(() => {
        setIsLoading(false);
        Alert.alert("Success", "Account updated successfully");
      })
      .catch(err => {
        setIsLoading(false);
        Alert.alert("Error", err.message);
      });
  };

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: () => {
            auth.signOut().then(() => {
              props.navigation.navigate("Auth");
            }).catch(err => {
              Alert.alert("Error", err.message);
            });
          }
        }
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Account",
      "Are you sure you want to delete your account? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setIsLoading(true);
            try {
              // Delete user profile image from Supabase storage
              try {
                const files = await supabase.storage.from("ProfilsImagesG2").list();
                const userImageFile = files.data?.find(f => f.name.startsWith(currentId));
                if (userImageFile) {
                  await supabase.storage.from("ProfilsImagesG2").remove([userImageFile.name]);
                }
              } catch (storageErr) {
                console.log("Storage deletion error:", storageErr);
              }

              // Delete user data from Firebase Realtime Database
              await ref_account.remove();

              // Delete user authentication account
              const currentUser = auth.currentUser;
              if (currentUser) {
                await currentUser.delete();
              }

              setIsLoading(false);
              Alert.alert(
                "Success",
                "Your account has been deleted successfully",
                [
                  {
                    text: "OK",
                    onPress: () => props.navigation.navigate("Auth")
                  }
                ]
              );
            } catch (error) {
              setIsLoading(false);
              console.log("Delete error:", error);

              // Handle specific Firebase auth errors
              if (error.code === 'auth/requires-recent-login') {
                Alert.alert(
                  "Re-authentication Required",
                  "Please log out and log back in, then try deleting your account again for security reasons.",
                  [
                    {
                      text: "OK",
                      onPress: () => {
                        auth.signOut().then(() => {
                          props.navigation.navigate("Auth");
                        });
                      }
                    }
                  ]
                );
              } else {
                Alert.alert("Error", error.message || "Failed to delete account");
              }
            }
          }
        }
      ]
    );
  };

  return (
    <ImageBackground
      source={require('../../assets/background2.png')}
      style={styles.container}>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Profile</Text>
          <Text style={styles.headerSubtitle}>Manage your account</Text>
        </View>

        <View style={styles.card}>
          {/* Profile Image */}
          <TouchableOpacity
            style={styles.imageContainer}
            onPress={pickImage}
            activeOpacity={0.8}
          >
            <Image
              source={UserImage ? { uri: UserImage } : require('../../assets/profile.png')}
              style={styles.profileImage}
            />
            <View style={styles.cameraButton}>
              <Ionicons name="camera" size={20} color="#fff" />
            </View>
          </TouchableOpacity>

          <Text style={styles.changePhotoText}>Tap to change photo</Text>

          {/* Input Fields */}
          <View style={styles.inputContainer}>
            <Ionicons name="person-outline" size={20} color="#AEC16F" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor="#999"
              value={Nom}
              onChangeText={setNom}
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="at-outline" size={20} color="#AEC16F" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Pseudo"
              placeholderTextColor="#999"
              value={Pseudo}
              onChangeText={setPseudo}
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#AEC16F" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#999"
              value={Email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="call-outline" size={20} color="#AEC16F" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              placeholderTextColor="#999"
              value={Numero}
              onChangeText={setNumero}
              keyboardType="phone-pad"
            />
          </View>

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isLoading}
          >
            <Ionicons name="checkmark-circle" size={22} color="#fff" />
            <Text style={styles.saveButtonText}>
              {isLoading ? 'Saving...' : 'Save Changes'}
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Action Buttons */}
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            disabled={isLoading}
          >
            <Ionicons name="log-out-outline" size={22} color="#F4A261" />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.deleteButton, isLoading && styles.deleteButtonDisabled]}
            onPress={handleDelete}
            disabled={isLoading}
          >
            <Ionicons name="trash-outline" size={22} color="#E63946" />
            <Text style={styles.deleteButtonText}>
              {isLoading ? 'Deleting...' : 'Delete Account'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <StatusBar style="light" />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 50,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  header: {
    marginBottom: 30,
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
  card: {
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 30,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 15,
  },
  imageContainer: {
    position: 'relative',
    marginBottom: 10,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: '#AEC16F',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  cameraButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#AEC16F',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  changePhotoText: {
    fontSize: 14,
    color: '#7f8c8d',
    marginBottom: 25,
  },
  inputContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 15,
    marginBottom: 16,
    paddingHorizontal: 15,
    height: 56,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#2c3e50',
  },
  saveButton: {
    width: '100%',
    backgroundColor: '#AEC16F',
    height: 56,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: "#AEC16F",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginLeft: 8,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 25,
  },
  logoutButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff5f0',
    height: 56,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#F4A261',
    marginBottom: 12,
  },
  logoutButtonText: {
    color: '#F4A261',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
  deleteButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff0f0',
    height: 56,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#E63946',
  },
  deleteButtonDisabled: {
    opacity: 0.6,
  },
  deleteButtonText: {
    color: '#E63946',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
});
