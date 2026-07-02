// Custom entry: expo-router first (sets up AppRegistry), then register the
// Android widget headless task. On iOS/web, register-widget resolves to a no-op
// module, so react-native-android-widget is never loaded there.
import 'expo-router/entry';
import './src/widgets/register-widget';
