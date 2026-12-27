import React from 'react';
import {Image,Pressable,ScrollView,StyleSheet as S,Text,TextInput,useWindowDimensions,View} from 'react-native';
import Svg,{Path,Circle,Rect,Defs,LinearGradient,Stop} from 'react-native-svg';
import {filterPreviewGames,gameCategories,previewGames} from './catalog';
import type {GamePreview, FilterCategory} from './catalog';
import {priceFor,owns} from './wallet';
import type {Wallet} from './wallet';

const icons:Record<string, React.ReactNode> = {
  profile: <><Circle cx="12" cy="8" r="4" /><Path d="M4 21a8 8 0 0 1 16 0" /></>,
  search: <><Circle cx="10.8" cy="10.8" r="6.8" /><Path d="m16 16 5 5" /></>,
  heart: <Path d="M20.8 8.8c0 5.2-8.8 10.1-8.8 10.1S3.2 14 3.2 8.8a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z" />,
  game: <><Path d="M6 8h12a4 4 0 0 1 3.8 5l-1.2 4a2 2 0 0 1-3.3 1l-2.1-2H8.8l-2.1 2a2 2 0 0 1-3.3-1l-1.2-4A4 4 0 0 1 6 8Z" /><Path d="M7 11v4m-2-2h4m7-1h.01M18 14h.01" /></>,
  puzzle: <><Path d="M9 3H5a2 2 0 0 0-2 2v4h3a2 2 0 1 1 0 4H3v4a2 2 0 0 0 2 2h4v-3a2 2 0 1 1 4 0v3h4a2 2 0 0 0 2-2v-4h-3a2 2 0 1 1 0-4h3V5a2 2 0 0 0-2-2h-4v3a2 2 0 1 1-4 0z" /></>,
  brain: <><Path d="M12 4a3 3 0 0 0-5.8 1.1A3.5 3.5 0 0 0 5 11.6a3.3 3.3 0 0 0 2.8 5.5A3 3 0 0 0 12 19z" /><Path d="M12 4a3 3 0 0 1 5.8 1.1 3.5 3.5 0 0 1 1.2 6.5 3.3 3.3 0 0 1-2.8 5.5A3 3 0 0 1 12 19M8 9h4m-4 5h4m4-5h-4m4 5h-4" /></>,
  word: <><Path d="M4 5h16M4 12h16M4 19h16" /><Path d="M8 3v4m8-4v4M8 10v4m8-4v4M8 17v4m8-4v4" /></>,
  strategy: <><Path d="M4 4h6v6H4zM14 4h6v6h-6zM9 14h6v6H9z" /><Path d="M10 7h4m-7 3v4h5m5-4v4h-2" /></>,
  racing: <><Path d="M7 3h10l3 18H4z" /><Path d="M9 6h6M8 11h2m4 0h2M7 17h2m6 0h2" /></>,
  arcade: <><Circle cx="7" cy="12" r="3" /><Circle cx="17" cy="8" r="2" /><Circle cx="17" cy="16" r="2" /><Path d="M10 12h3" /></>,
  adventure: <><Path d="m12 3 8 4v6c0 4.5-3.4 7.4-8 8-4.6-.6-8-3.5-8-8V7z" /><Path d="m9 12 2 2 4-4" /></>,
  arrow: <><Path d="M5 12h14m-6-6 6 6-6 6" /></>,
  close: <><Path d="m18 6-12 12M6 6l12 12" /></>,
  play: <Path d="m8 5 11 7-11 7z" />,
  lock: <><Rect x="4" y="10" width="16" height="11" rx="2" /><Path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
};
function Icon({name,size=20,color='#7850d2',filled=false}:{name:string;size?:number;color?:string;filled?:boolean}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth={1.85}
    strokeLinecap="round" strokeLinejoin="round" fill={filled?color:'none'}>{icons[name.toLowerCase()]}</Svg>;
}
function Wash({warm=false}:{warm?:boolean}) {
  const colors = warm?['#ff6300','#fa006f','#bd35db']:['#5222f5','#8032fb','#ba48f5'];
  return <View pointerEvents="none" style={S.absoluteFill}><Svg width="100%" height="100%">
    <Defs><LinearGradient id="wash" x1="0%" x2="100%" y1="0%" y2="70%">
      {colors.map((c,i)=><Stop key={c} offset={i*0.5} stopColor={c}/>)}
    </LinearGradient></Defs>
    <Rect width="100%" height="100%" fill="url(#wash)"/>
    {warm && <Circle cx="74%" cy="38%" r="105" fill="none" stroke="#ffffff20" strokeWidth={20}/>}
  </Svg></View>;
}
export const logo = require('./art/iq-play-box-mark.png');
const diamond = require('./art/diamond.png');
type Tab = 'Games'|'Activities'|'Diamonds'|'Profile';
type Nav = {go:(tab:Tab)=>void};
export function Header({go,balance,search}:{balance:number;search:()=>void}&Nav) {
  return <View style={s.header}>
    <Wash/>
    <Image source={logo} style={{width:43,height:43,borderRadius:13}} resizeMode="contain"/>
    <Text numberOfLines={1} adjustsFontSizeToFit style={{flex:1,fontSize:19,color:'white',fontWeight:'600'}}>IQ Play Box</Text>
    <Pressable onPress={()=>go('Diamonds')} accessibilityLabel="Test diamond balance" style={s.money}>
      <Image source={diamond} style={s.navArt}/><Text style={{fontSize:17,color:'#64320d',fontWeight:'700'}}>{balance}</Text>
    </Pressable>
    <Pressable onPress={search} accessibilityLabel="Search games" style={s.search}><Icon name="search" color="white" size={23}/></Pressable>
  </View>;
}
const tabs = [
  ['Games','Home',require('./art/home.png')], ['Activities','Activities',require('./art/hint.png')],
  ['Diamonds','Rewards',require('./art/gift.png')], ['Profile','Profile',null],
] as const;
export function Dock({go,tab}:Nav & {tab:Tab}) {
  return <View style={s.dock}>{tabs.map(([key,label,image])=>
    <Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:key===tab}}
      onPress={()=>go(key)} style={[s.tab,key===tab&&{backgroundColor:'#efe6ff'}]}>
      {image ? <Image source={image} style={s.navArt} resizeMode="contain"/> : <Icon name="profile" size={24} color="#ab497c"/>}
      <Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,color:key===tab?'#5828b4':'#625e71'}}>{label}</Text>
    </Pressable>)}</View>;
}
const tones:Record<string,string>={All:'#7346eb',Brain:'#ae386d',Word:'#077f77',Strategy:'#176891',Adventure:'#27765e',Puzzle:'#664798',Racing:'#a14314',Arcade:'#235abb'};
type Props = {
  wallet:Wallet; saved:string[]; toggle:(id:string)=>void; open:(g:GamePreview)=>void;
  searching:boolean; close:()=>void; query:string; setQuery:(q:string)=>void;
  category:FilterCategory; select:(c:FilterCategory)=>void;
} & Nav;
export function Home({wallet,saved,toggle,open,searching,close,query,setQuery,category,select,go}:Props) {
  const {width}=useWindowDimensions();
  const col=width>=720?4:2;
  const gridWidth=Math.floor((width-32-(col-1)*12)/col);
  const games=filterPreviewGames(category,query);
  const favorites=saved.map(id=>previewGames.find(g=>g.id===id)).filter((g):g is GamePreview=>!!g);
  const picks=[...previewGames.filter(g=>g.available),...previewGames.filter(g=>!g.available).slice(0,4)];
  function card(g:GamePreview,small=false) {
    const fav=saved.includes(g.id);
    const color=tones[g.category];
    const badge=g.available?'Free':owns(wallet,g)?'Unlocked':priceFor(wallet,g)+' test';
    return <View key={g.id} style={[s.card,{width:small?Math.min(188,Math.floor(width*.36)):gridWidth}]}>
      <Pressable onPress={()=>open(g)} accessibilityRole="button" accessibilityLabel={g.title+(g.available?' play free':' preview')}>
        <View>
          <Image source={g.cover} style={{width:'100%',aspectRatio:1.42}}/>
          {!g.available&&<Text style={{position:'absolute',right:6,bottom:5,fontSize:10,color:'white',backgroundColor:'#281538db',paddingHorizontal:6,borderRadius:7}}>Preview</Text>}
        </View>
        <View style={[s.badge,g.available&&{backgroundColor:'#007f70'}]}>
          <Icon name={g.available?'play':'lock'} size={13} color="white"/>
          {!g.available&&!owns(wallet,g)&&<Image source={diamond} style={{width:14,height:14}}/>}
          <Text style={{fontSize:10,color:'white'}}>{badge}</Text>
        </View>
        <View style={{paddingHorizontal:10,paddingVertical:9,gap:6}}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:small?14:15,color:'#221c32',fontWeight:'500'}}>{g.title}</Text>
          <View style={[s.pill,{backgroundColor:color+'16'}]}>
            <Icon name={g.category} color={color} size={13}/><Text style={{color,fontSize:11}}>{g.category}</Text>
          </View>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{selected:fav}} accessibilityLabel={(fav?'Unsave ':'Save ')+g.title}
        onPress={()=>toggle(g.id)} style={s.heart} hitSlop={6}>
        <Icon name="heart" color={fav?'#fb3876':'#827695'} size={16} filled={fav}/>
      </Pressable>
    </View>;
  }
  function row(items:GamePreview[]) {
    return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:11,paddingBottom:6}}>
      {items.map(g=>card(g,true))}</ScrollView>;
  }
  return <>
    {searching ? <View style={s.input}>
      <Icon name="search"/><TextInput style={{flex:1,color:'#221c32',fontSize:16}} autoFocus value={query}
        placeholder="Search games" placeholderTextColor="#796e93" onChangeText={setQuery}/>
      <Pressable onPress={close} accessibilityLabel="Close search" hitSlop={8}><Icon name="close"/></Pressable>
    </View> : <>
      <Pressable onPress={()=>go('Diamonds')} style={s.banner}>
        <Wash warm/><Image source={diamond} style={{width:45,height:45}} resizeMode="contain"/>
        <View style={{flex:1}}><Text style={{color:'white',fontSize:18,fontWeight:'600'}}>Diamond rewards</Text>
          <Text style={{color:'white',fontSize:13}}>Try the wallet</Text></View>
        <View style={s.search}><Text style={{color:'white',fontSize:17}}>{wallet.balance}</Text><Text style={{fontSize:10,color:'white'}}>Test</Text></View>
        <Icon name="arrow" color="white"/>
      </Pressable>
      <View style={s.heading}><Image source={require('./art/heart.png')} style={s.navArt}/><Text style={s.title}>Favorites</Text></View>
      {favorites.length?row(favorites):<View style={s.empty}><Icon name="heart" size={16} color="#897f9c"/><Text style={{color:'#686378'}}>Tap a heart to save a game</Text></View>}
      <View style={s.heading}><Icon name="play"/><Text style={s.title}>Start playing</Text></View>
      {row(picks)}
    </>}
    <View style={s.heading}><Text style={s.title}>Categories</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:14,paddingHorizontal:3,paddingBottom:5}}>
      {gameCategories.map(c=><Pressable key={c} onPress={()=>select(c)} accessibilityState={{selected:c===category}} style={{alignItems:'center',gap:5}}>
        <View style={[s.category,c===category&&{backgroundColor:'#8051ef'}]}>
          <Icon name={c==='All'?'game':c} size={25} color={c===category?'white':tones[c]}/>
        </View><Text style={{fontSize:12,color:c===category?'#6225c3':'#655f75'}}>{c}</Text>
      </Pressable>)}
    </ScrollView>
    <View style={s.heading}><Icon name="game"/><Text style={s.title}>{category==='All'?'All games':category}</Text>
      <Text style={{color:'#756c86',fontSize:12}}>{games.length} {games.length===1?'game':'games'}</Text></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,paddingBottom:12}}>
      {games.map(g=>card(g))}
      {!games.length&&<Text style={{color:'#756c86'}}>No matches. Try another category or search.</Text>}
    </View>
  </>;
}
const s=S.create({
  header:{backgroundColor:'#6b28ee',flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:15,height:72,overflow:'hidden',borderBottomLeftRadius:26,borderBottomRightRadius:26},
  money:{flexDirection:'row',alignItems:'center',paddingHorizontal:10,gap:4,height:43,borderRadius:22,backgroundColor:'#ffdc72',borderBottomWidth:3,borderColor:'#f69715'},
  search:{alignItems:'center',justifyContent:'center',backgroundColor:'#ffffff26',borderWidth:1,borderColor:'#ffffff47',width:42,height:43,borderRadius:15},
  dock:{flexDirection:'row',backgroundColor:'white',marginHorizontal:12,marginBottom:8,borderRadius:25,padding:6,elevation:7},
  tab:{flex:1,alignItems:'center',justifyContent:'center',borderRadius:20,gap:2,height:55},
  navArt:{width:24,height:24},
  banner:{backgroundColor:'#ea226f',flexDirection:'row',alignItems:'center',padding:12,gap:9,minHeight:78,overflow:'hidden',borderRadius:22,borderBottomWidth:4,borderColor:'#e45da4'},
  heading:{flexDirection:'row',alignItems:'center',gap:7,marginTop:19,marginBottom:11},
  title:{flex:1,fontSize:20,color:'#211c33',fontWeight:'500'},
  empty:{backgroundColor:'#ffffffdb',padding:11,borderRadius:15,borderWidth:1,borderStyle:'dashed',borderColor:'#bcb2ce',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  card:{backgroundColor:'white',borderRadius:20,overflow:'hidden',borderBottomWidth:4,borderColor:'#ded9f4',elevation:2},
  badge:{backgroundColor:'#281538e6',position:'absolute',top:8,left:6,paddingVertical:5,paddingHorizontal:6,alignItems:'center',flexDirection:'row',gap:2,borderRadius:15},
  heart:{position:'absolute',right:7,top:7,width:28,height:28,borderRadius:16,backgroundColor:'#ffffffef',alignItems:'center',justifyContent:'center'},
  pill:{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',gap:4,borderRadius:14,paddingHorizontal:8,paddingVertical:4},
  category:{backgroundColor:'white',alignItems:'center',justifyContent:'center',width:55,height:55,borderRadius:19,elevation:3},
  input:{backgroundColor:'white',flexDirection:'row',gap:8,alignItems:'center',paddingHorizontal:14,minHeight:52,borderRadius:16},
});
