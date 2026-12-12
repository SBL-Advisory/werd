// Background tasks must be defined when the bundle loads, before any screen:
// Android can start the app without its interface to run them.
import './src/features/notifications/background-task';
import 'expo-router/entry';
