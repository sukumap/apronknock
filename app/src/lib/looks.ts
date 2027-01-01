import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree'
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito'
import { Gloock_400Regular } from '@expo-google-fonts/gloock'
import { HankenGrotesk_400Regular, HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk'
import { InstrumentSans_400Regular, InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans'
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one'
import { NunitoSans_400Regular, NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans'
import { Philosopher_700Bold } from '@expo-google-fonts/philosopher'
import { RethinkSans_400Regular, RethinkSans_600SemiBold, RethinkSans_800ExtraBold } from '@expo-google-fonts/rethink-sans'
import { Rubik_400Regular, Rubik_600SemiBold } from '@expo-google-fonts/rubik'
import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif'

export interface Colors { bg: string; ink: string; soft: string; line: string; field: string; card: string; act: string; onAct: string; saffron: string; onSaffron: string; bad: string; star: string; mine: string; onMine: string }
export interface Look {
  name: string
  light: Colors
  /** Without this, people whose phone is set to dark get the light colors too. */
  dark?: Colors
  /** The bar at the top of every screen. `edge` is the line under it. */
  bar: { bg: string; ink: string; on: string; edge: string }
  /** The first part of the home page. */
  hero: { kind: 'split' | 'market' | 'cover' | 'night' | 'poster' | 'arch'; bg: string; title: string; text: string; button: string; onButton: string; first: number }
  /** Corner sizes: pictures and cards, then buttons and fields. */
  round: number; button: number
  fonts: { body: string; medium: string; head: string }
  files: Record<string, number>
}
export const LOOKS = {
  aubergine: {
    name: 'Aubergine',
    light: { bg: '#ffffff', ink: '#2a0f28', soft: '#6b5169', line: '#dccfda', field: '#f6eef5', card: '#ffffff', act: '#451741', onAct: '#ffffff', saffron: '#ffc531', onSaffron: '#2a0f28', bad: '#b52a17', star: '#c97a00', mine: '#451741', onMine: '#ffffff' },
    dark: { bg: '#1c0b1b', ink: '#f8eef6', soft: '#c9afc6', line: '#533050', field: '#2d142b', card: '#261024', act: '#ffc531', onAct: '#2a0f28', saffron: '#ffc531', onSaffron: '#2a0f28', bad: '#ff8a75', star: '#ffc531', mine: '#6b2f65', onMine: '#ffffff' },
    bar: { bg: '#451741', ink: '#ffffff', on: '#ffc531', edge: '#451741' },
    hero: { kind: 'split', bg: '#451741', title: '#ffffff', text: '#ffffff', button: '#ffc531', onButton: '#2a0f28', first: 0 },
    round: 14, button: 10, fonts: { body: 'Figtree_400Regular', medium: 'Figtree_600SemiBold', head: 'Gabarito_700Bold' }, files: { Figtree_400Regular, Figtree_600SemiBold, Gabarito_700Bold },
  },
  market: {
    name: 'Saturday Market',
    light: { bg: '#ffffff', ink: '#14281b', soft: '#4c6153', line: '#cfddd1', field: '#eaf5e3', card: '#ffffff', act: '#1d6a39', onAct: '#ffffff', saffron: '#cf3a1d', onSaffron: '#ffffff', bad: '#b3261e', star: '#b86a00', mine: '#1d6a39', onMine: '#ffffff' },
    bar: { bg: '#ffffff', ink: '#14281b', on: '#cf3a1d', edge: '#cfddd1' },
    hero: { kind: 'market', bg: '#dcf0cf', title: '#124a27', text: '#14281b', button: '#cf3a1d', onButton: '#ffffff', first: 1 },
    round: 20, button: 24, fonts: { body: 'RethinkSans_400Regular', medium: 'RethinkSans_600SemiBold', head: 'RethinkSans_800ExtraBold' }, files: { RethinkSans_400Regular, RethinkSans_600SemiBold, RethinkSans_800ExtraBold },
  },
  cookbook: {
    name: 'Cookbook',
    light: { bg: '#ffffff', ink: '#171514', soft: '#5d5854', line: '#d8d4d0', field: '#f3f1ef', card: '#ffffff', act: '#171514', onAct: '#ffffff', saffron: '#c2132c', onSaffron: '#ffffff', bad: '#b3122a', star: '#c2132c', mine: '#171514', onMine: '#ffffff' },
    bar: { bg: '#ffffff', ink: '#171514', on: '#c2132c', edge: '#171514' },
    hero: { kind: 'cover', bg: '#ffffff', title: '#171514', text: '#3b3735', button: '#c2132c', onButton: '#ffffff', first: 5 },
    round: 0, button: 0, fonts: { body: 'InstrumentSans_400Regular', medium: 'InstrumentSans_600SemiBold', head: 'YoungSerif_400Regular' }, files: { InstrumentSans_400Regular, InstrumentSans_600SemiBold, YoungSerif_400Regular },
  },
  supper: {
    name: 'Candlelight Supper',
    light: { bg: '#10211c', ink: '#f4eee4', soft: '#b5c4bc', line: '#31493f', field: '#1a322a', card: '#162a23', act: '#ffb58a', onAct: '#2b1408', saffron: '#ffb58a', onSaffron: '#2b1408', bad: '#ff9583', star: '#ffb58a', mine: '#2d5a4c', onMine: '#ffffff' },
    bar: { bg: '#0b1814', ink: '#f4eee4', on: '#ffb58a', edge: '#0b1814' },
    hero: { kind: 'night', bg: '#0b1814', title: '#ffffff', text: '#ffffff', button: '#ffb58a', onButton: '#2b1408', first: 3 },
    round: 6, button: 4, fonts: { body: 'HankenGrotesk_400Regular', medium: 'HankenGrotesk_600SemiBold', head: 'Gloock_400Regular' }, files: { HankenGrotesk_400Regular, HankenGrotesk_600SemiBold, Gloock_400Regular },
  },
  spice: {
    name: 'Spice Box',
    light: { bg: '#fffdf6', ink: '#3a0d12', soft: '#77474a', line: '#efd28f', field: '#ffefc2', card: '#ffffff', act: '#b81420', onAct: '#ffffff', saffron: '#ffbe1a', onSaffron: '#3a0d12', bad: '#b81420', star: '#c46a00', mine: '#b81420', onMine: '#ffffff' },
    bar: { bg: '#b81420', ink: '#ffffff', on: '#ffbe1a', edge: '#b81420' },
    hero: { kind: 'poster', bg: '#ffbe1a', title: '#a30f1b', text: '#3a0d12', button: '#a30f1b', onButton: '#ffffff', first: 6 },
    round: 26, button: 24, fonts: { body: 'Rubik_400Regular', medium: 'Rubik_600SemiBold', head: 'LilitaOne_400Regular' }, files: { Rubik_400Regular, Rubik_600SemiBold, LilitaOne_400Regular },
  },
  tile: {
    name: 'Blue Tile Kitchen',
    light: { bg: '#ffffff', ink: '#0e1f4d', soft: '#4d5a80', line: '#c6d3f0', field: '#e9f0ff', card: '#ffffff', act: '#1b43bd', onAct: '#ffffff', saffron: '#ffe04d', onSaffron: '#0e1f4d', bad: '#b52a17', star: '#b97500', mine: '#1b43bd', onMine: '#ffffff' },
    bar: { bg: '#ffffff', ink: '#0e1f4d', on: '#1b43bd', edge: '#c6d3f0' },
    hero: { kind: 'arch', bg: '#1b43bd', title: '#ffffff', text: '#ffffff', button: '#ffe04d', onButton: '#0e1f4d', first: 4 },
    round: 12, button: 8, fonts: { body: 'NunitoSans_400Regular', medium: 'NunitoSans_700Bold', head: 'Philosopher_700Bold' }, files: { NunitoSans_400Regular, NunitoSans_700Bold, Philosopher_700Bold },
  },
} satisfies Record<string, Look>
export type LookName = keyof typeof LOOKS
