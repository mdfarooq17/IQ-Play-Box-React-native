import React, {useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,StyleSheet as S,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {icons} from './symbols';
import {filterPreviewGames,gameCategories,previewGames} from './catalog';
import type {GamePreview, FilterCategory} from './catalog';
import {priceFor,owns,activityKey} from './wallet';
import type {Wallet} from './wallet';

function Icon({name,size=20,color='#7850d2',filled=false}:{name:string;size?:number;color?:string;filled?:boolean}) {
  return <Image source={icons[filled?'liked':name.toLowerCase()]} style={{width:size,height:size,tintColor:color}}/>;
}
function Wash({warm=false}:{warm?:boolean}) {
  return <Image source={warm?require('./art/banner.png'):require('./art/header.png')}
    resizeMode="stretch" style={{position:'absolute',top:0,left:0,width:'100%',height:warm?82:74}}/>;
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
  wallet:Wallet; saved:string[]; toggle:(id:string)=>void; open:(g:GamePreview)=>void; play:(g:GamePreview)=>void;
  searching:boolean; close:()=>void; query:string; setQuery:(q:string)=>void;
  category:FilterCategory; select:(c:FilterCategory)=>void;
} & Nav;
export function Home({wallet,saved,toggle,open,play,searching,close,query,setQuery,category,select,go}:Props) {
  const {width,height}=useWindowDimensions();
  const short=height<640;
  const [details,setDetails]=useState<GamePreview|null>(null);
  const longPressed=useRef(false);
  const col=width>=720?4:2;
  const gridWidth=Math.floor((width-32-(col-1)*12)/col);
  const games=filterPreviewGames(category,query);
  const favorites=saved.map(id=>previewGames.find(g=>g.id===id)).filter((g):g is GamePreview=>!!g);
  const picks=[...previewGames.filter(g=>g.available),...previewGames.filter(g=>!g.available).slice(0,4)];
  function card(g:GamePreview,small=false) {
    const color=tones[g.category];
    const badge=g.available?'Free':owns(wallet,g)?'Unlocked':String(priceFor(wallet,g));
    const cardWidth=small?(short?Math.max(90,Math.min(125,Math.floor(width*.28))):Math.max(106,Math.min(158,Math.floor(width*.31)))):gridWidth;
    return <View key={g.id} style={[s.card,small&&s.compact,{width:cardWidth}]}>
      <Pressable onPressIn={()=>{longPressed.current=false}} onLongPress={()=>{longPressed.current=true;setDetails(g)}}
        onPress={()=>{if(!longPressed.current)open(g)}} accessibilityRole="button" accessibilityLabel={g.title+(g.available?' play free':' preview')}
        accessibilityHint="Open game. Game details and favorites also available."
        accessibilityActions={[{name:'details',label:'Game details'}]} onAccessibilityAction={event=>{if(event.nativeEvent.actionName==='details')setDetails(g)}}>
        <View>
          <Image source={g.cover} resizeMode="cover" style={{width:cardWidth,height:Math.round(cardWidth/1.42)}}/>
          {!small&&!g.available&&<Text style={{position:'absolute',right:6,bottom:5,fontSize:10,color:'white',backgroundColor:'#281538db',paddingHorizontal:6,borderRadius:7}}>Preview</Text>}
        </View>
        {!small&&<><View style={[s.badge,g.available&&{backgroundColor:'#007f70'}]}>
          <Icon name={g.available?'play':'lock'} size={13} color="white"/>
          {!g.available&&!owns(wallet,g)&&<Image source={diamond} style={{width:14,height:14}}/>}
          <Text style={{fontSize:10,color:'white'}}>{badge}</Text>
        </View>
        <View style={{paddingHorizontal:10,paddingVertical:9,gap:6}}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:small?14:15,color:'#221c32',fontWeight:'500'}}>{g.title}</Text>
          <View style={[s.pill,{backgroundColor:color+'16'}]}>
            <Icon name={g.category} color={color} size={13}/><Text style={{color,fontSize:11}}>{g.category}</Text>
          </View>
        </View></>}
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
      <Pressable onPress={()=>go('Activities')} style={[s.banner,short&&s.shortBanner]}>
        <Wash warm/><Image source={diamond} style={{width:short?33:45,height:short?33:45}} resizeMode="contain"/>
        <View style={{flex:1}}><Text style={{color:'white',fontSize:short?16:18,fontWeight:'600'}}>Earn diamonds</Text>
          <Text style={{color:'white',fontSize:short?11:13}}>Activities · Test rewards</Text></View>
        <View style={s.search}><Text style={{color:'white',fontSize:17}}>{wallet.history.find(e=>e.source===activityKey())?.delta??0}</Text><Text style={{fontSize:10,color:'white'}}>Today</Text></View>
        <Icon name="arrow" color="white"/>
      </Pressable>
      {favorites.length>0&&<><View style={[s.heading,short&&s.shortHeading]}><Image source={require('./art/heart.png')} style={s.navArt}/><Text style={s.title}>Favorites</Text></View>
      {row(favorites)}</>}
      <View style={[s.heading,short&&s.shortHeading]}><Icon name="play"/><Text style={s.title}>Start playing</Text></View>
      {row(picks)}
    </>}
    <View style={[s.heading,short&&s.shortHeading]}><Text style={s.title}>Categories</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:14,paddingHorizontal:3,paddingBottom:5}}>
      {gameCategories.map(c=><Pressable key={c} onPress={()=>select(c)} accessibilityState={{selected:c===category}} accessibilityRole="button" accessibilityLabel={c} style={[s.category,c===category&&{backgroundColor:'#8051ef'}]}>
        <Icon name={c==='All'?'game':c} size={20} color={c===category?'white':tones[c]}/><Text numberOfLines={1} style={{fontSize:13,color:c===category?'white':'#655f75'}}>{c}</Text>
      </Pressable>)}
    </ScrollView>
    <View style={[s.heading,short&&s.shortHeading]}><Icon name="game"/><Text style={s.title}>{category==='All'?'All games':category}</Text>
      <Text style={{color:'#756c86',fontSize:12}}>{games.length} {games.length===1?'game':'games'}</Text></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,paddingBottom:12}}>
      {games.map(g=>card(g))}
      {!games.length&&<Text style={{color:'#756c86'}}>No matches. Try another category or search.</Text>}
    </View>
    <Modal visible={details!==null} transparent animationType="slide" onRequestClose={()=>setDetails(null)}>
      <View style={s.modalRoot}>
        <Pressable accessibilityLabel="Dismiss game details" style={S.absoluteFill} onPress={()=>setDetails(null)}/>
        {details&&<View accessibilityViewIsModal style={s.sheet}>
          <ScrollView contentContainerStyle={s.sheetContent} keyboardShouldPersistTaps="handled">
          <View style={s.handle}/>
          <Image source={details.cover} resizeMode="cover" style={s.sheetArt}/>
          <Text style={s.sheetTitle}>{details.title}</Text>
          <View style={s.sheetMeta}><Text style={s.sheetCategory}>{details.category}</Text><Text style={s.sheetCategory}>{details.available?'Free':`${priceFor(wallet,details)} test diamonds`}</Text></View>
          <Text style={s.sheetDescription}>{details.subtitle}</Text>
          <Pressable accessibilityRole="button" accessibilityState={{selected:saved.includes(details.id)}} onPress={()=>toggle(details.id)} style={s.sheetSecondary}>
            <Icon name="heart" filled={saved.includes(details.id)} color="#a13b72"/><Text style={s.sheetSecondaryText}>{saved.includes(details.id)?'Remove from favorites':'Add to favorites'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={()=>{const game=details;setDetails(null);game.available?play(game):open(game)}} style={s.sheetPrimary}>
            <Text style={s.sheetPrimaryText}>{details.available?'Play free':'View preview'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={()=>setDetails(null)} style={s.sheetSecondary}><Text style={s.sheetSecondaryText}>Close</Text></Pressable>
          </ScrollView>
        </View>}
      </View>
    </Modal>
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
  shortBanner:{minHeight:60,padding:8,gap:6},
  shortHeading:{marginTop:8,marginBottom:5},
  heading:{flexDirection:'row',alignItems:'center',gap:7,marginTop:19,marginBottom:11},
  title:{flex:1,fontSize:20,color:'#211c33',fontWeight:'500'},
  empty:{backgroundColor:'#ffffffdb',padding:11,borderRadius:15,borderWidth:1,borderStyle:'dashed',borderColor:'#bcb2ce',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  card:{backgroundColor:'white',borderRadius:20,overflow:'hidden',borderBottomWidth:4,borderColor:'#ded9f4',elevation:2},
  badge:{backgroundColor:'#281538e6',position:'absolute',top:8,left:6,paddingVertical:5,paddingHorizontal:6,alignItems:'center',flexDirection:'row',gap:2,borderRadius:15},
  heart:{position:'absolute',right:7,top:7,width:28,height:28,borderRadius:16,backgroundColor:'#ffffffef',alignItems:'center',justifyContent:'center'},
  pill:{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',gap:4,borderRadius:14,paddingHorizontal:8,paddingVertical:4},
  compact:{borderBottomWidth:0,borderRadius:15},
  category:{backgroundColor:'white',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:6,minHeight:44,paddingHorizontal:12,borderRadius:14,elevation:3},
  modalRoot:{flex:1,backgroundColor:'#1a122f99',justifyContent:'flex-end'},
  sheet:{maxHeight:'92%',backgroundColor:'white',borderTopLeftRadius:28,borderTopRightRadius:28},
  sheetContent:{padding:20,paddingBottom:30,gap:10},
  handle:{width:44,height:5,borderRadius:3,backgroundColor:'#d8cde8',alignSelf:'center',marginBottom:4},
  sheetArt:{width:'100%',aspectRatio:1.55,maxHeight:220,borderRadius:16},
  sheetTitle:{fontSize:26,fontWeight:'700',color:'#211c33'},
  sheetDescription:{fontSize:15,color:'#625e71',lineHeight:22},
  sheetMeta:{flexDirection:'row',gap:8,flexWrap:'wrap'},
  sheetCategory:{backgroundColor:'#eee8fa',color:'#553586',borderRadius:12,paddingHorizontal:10,paddingVertical:5,fontSize:13},
  sheetPrimary:{minHeight:46,backgroundColor:'#7346eb',borderRadius:13,alignItems:'center',justifyContent:'center'},
  sheetPrimaryText:{fontWeight:'700',color:'white',fontSize:16},
  sheetSecondary:{minHeight:44,borderWidth:1,borderColor:'#ded9f4',borderRadius:13,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
  sheetSecondaryText:{color:'#553586',fontSize:15,fontWeight:'600'},
  input:{backgroundColor:'white',flexDirection:'row',gap:8,alignItems:'center',paddingHorizontal:14,minHeight:52,borderRadius:16},
});
