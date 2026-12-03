import { createSlice, PayloadAction } from '@reduxjs/toolkit';

/** Sidebar content types */
export type SidebarContentType =
  | { type: 'filter-args'; filterIdx: number; filterName: string }
  | { type: 'pid-props'; filterIdx: number; ipidIdx: number }
  | null;

/** Redux state for layout-related UI settings */
interface LayoutState {
  /** Sidebar content, or null when none is selected */
  sidebarContent: SidebarContentType;
  /** Whether sidebar panel is visible */
  isSidebarOpen: boolean;
}

const initialState: LayoutState = {
  sidebarContent: null,
  isSidebarOpen: false,
};

const layoutSlice = createSlice({
  name: 'layout',
  initialState,
  reducers: {
    /** Sets the sidebar content and opens the sidebar when the content is not null. */
    setSidebarContent: (state, action: PayloadAction<SidebarContentType>) => {
      state.sidebarContent = action.payload;
      if (action.payload !== null) {
        state.isSidebarOpen = true;
      }
    },

    /** Toggle sidebar visibility */
    toggleSidebar: (state) => {
      state.isSidebarOpen = !state.isSidebarOpen;
    },

    /** Hides the sidebar and clears its content. */
    closeSidebar: (state) => {
      state.sidebarContent = null;
      state.isSidebarOpen = false;
    },
  },
});

export const { setSidebarContent, toggleSidebar, closeSidebar } =
  layoutSlice.actions;
export default layoutSlice.reducer;
